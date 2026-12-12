import type { BreakStatementCst } from '../../../concrete_syntax_tree/statement.type.ts';
import type { AbstractSyntaxTreeContext } from '../../abstract-syntax-tree-context.ts';
import { BaseStatementAst, StatementAstControlFlow, type StatementAstData } from '../base-statement-ast.ts';

/**
 * PGSL structure holding a break statement.
 */
export class BreakStatementAst extends BaseStatementAst<BreakStatementCst, BreakStatementAstData> {
    /**
     * Validate data of current structure.
     * 
     * @param _pContext - Validation context.
     */
    protected onProcess(_pContext: AbstractSyntaxTreeContext): BreakStatementAstData {
        // Static behaviour.
        return {
            controlFlow: [StatementAstControlFlow.Break]
        };
    }
}

export type BreakStatementAstData = StatementAstData;