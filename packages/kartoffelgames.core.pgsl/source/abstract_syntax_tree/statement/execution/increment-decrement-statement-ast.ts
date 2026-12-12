import { EnumUtil } from '@kartoffelgames/core';
import type { IncrementDecrementStatementCst } from '../../../concrete_syntax_tree/statement.type.ts';
import { PgslOperator } from '../../../enum/pgsl-operator.enum.ts';
import type { AbstractSyntaxTreeContext } from '../../abstract-syntax-tree-context.ts';
import { ExpressionAstBuilder } from '../../expression/expression-ast-builder.ts';
import type { IExpressionAst } from '../../expression/i-expression-ast.interface.ts';
import { BaseStatementAst, StatementAstControlFlow, type StatementAstData } from '../base-statement-ast.ts';

/**
 * PGSL structure holding a increment or decrement statement.
 */
export class IncrementDecrementStatementAst extends BaseStatementAst<IncrementDecrementStatementCst, IncrementDecrementStatementAstData> {
    /**
     * Validate data of current structure.
     * 
     * @param pContext - Validation context.
     * @param pCst - Cst data.
     */
    protected onProcess(pContext: AbstractSyntaxTreeContext, pCst: IncrementDecrementStatementCst): IncrementDecrementStatementAstData {
        return {
            // Statement data.
            operator: EnumUtil.cast<PgslOperator>(PgslOperator, pCst.operator, PgslOperator.None),
            expression: ExpressionAstBuilder.build(pCst.expression).process(pContext),

            // Static behaviour.
            controlFlow: [StatementAstControlFlow.Next]
        };
    }
}

export type IncrementDecrementStatementAstData = {
    operator: PgslOperator;
    expression: IExpressionAst;
} & StatementAstData;