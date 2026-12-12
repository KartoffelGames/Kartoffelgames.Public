import type { SwitchStatementCst } from '../../../concrete_syntax_tree/statement.type.ts';
import type { AbstractSyntaxTreeContext } from '../../abstract-syntax-tree-context.ts';
import { ExpressionAstBuilder } from '../../expression/expression-ast-builder.ts';
import type { IExpressionAst } from '../../expression/i-expression-ast.interface.ts';
import { BaseStatementAst, StatementAstControlFlow, type StatementAstData } from '../base-statement-ast.ts';
import { BlockStatementAst } from '../execution/block-statement-ast.ts';

/**
 * PGSL structure for a switch statement with optional default block.
 */
export class SwitchStatementAst extends BaseStatementAst<SwitchStatementCst, SwitchStatementAstData> {
    /**
     * Validate data of current structure.
     * 
     * @param pContext - Validation context.
     * @param pCst - Cst data.
     */
    protected override onProcess(pContext: AbstractSyntaxTreeContext, pCst: SwitchStatementCst): SwitchStatementAstData {
        // Trace expression.
        const lExpression: IExpressionAst | null = ExpressionAstBuilder.build(pCst.expression).process(pContext);
        if (!lExpression) {
            throw new Error('Expression could not be build.');
        }

        // Trace block in switch scope
        return pContext.pushScope('switch', () => {
            const lCases: Array<SwitchStatementAstSwitchCase> = [];

            // Validate each case.
            for (const lCaseData of pCst.cases) {
                // Build case block.
                const lCaseBlock: BlockStatementAst = new BlockStatementAst(lCaseData.block).process(pContext);

                // Build any case value.
                const lCaseExpressions: Array<IExpressionAst> = lCaseData.expressions.map((lCaseValue) => {
                    return ExpressionAstBuilder.build(lCaseValue).process(pContext);
                });

                lCases.push({
                    cases: lCaseExpressions,
                    block: lCaseBlock
                });
            }

            // Trace default block.
            const lDefault: BlockStatementAst = new BlockStatementAst(pCst.default).process(pContext);

            // Merge any control flow from any case and default.
            const lControlFlows: Array<StatementAstControlFlow> = (() => {
                // Map case blocks.
                const lCaseBlockFlows: Array<StatementAstControlFlow> = lCases.flatMap((pCase) => {
                    return pCase.block.data.controlFlow;
                });

                // Merge into a set, to create a distinct list, initialize with default block control flows.
                const lCaseControlFlows: Set<StatementAstControlFlow> = new Set<StatementAstControlFlow>(lDefault.data.controlFlow);
                for (const lCaseBlockControlFlow of lCaseBlockFlows) {
                    lCaseControlFlows.add(lCaseBlockControlFlow);
                }

                // If it contains a "break", the break is replaced by a "next" as it does not affect outside statements.
                if (lCaseControlFlows.has(StatementAstControlFlow.Break)) {
                    lCaseControlFlows.delete(StatementAstControlFlow.Break);
                    lCaseControlFlows.add(StatementAstControlFlow.Next);
                }

                return [...lCaseControlFlows];
            })();

            return {
                expression: lExpression,
                cases: lCases,
                default: lDefault,
                controlFlow: lControlFlows
            };
        }, this);
    }
}

export type SwitchStatementAstSwitchCase = {
    readonly cases: Array<IExpressionAst>;
    readonly block: BlockStatementAst;
};

export type SwitchStatementAstData = {
    expression: IExpressionAst;
    cases: Array<SwitchStatementAstSwitchCase>;
    default: BlockStatementAst;
} & StatementAstData;