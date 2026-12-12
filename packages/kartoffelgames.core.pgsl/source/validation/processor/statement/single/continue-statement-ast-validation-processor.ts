import { DoWhileStatementAst } from '../../../../abstract_syntax_tree/statement/branch/do-while-statement-ast.ts';
import { ForStatementAst } from '../../../../abstract_syntax_tree/statement/branch/for-statement-ast.ts';
import { WhileStatementAst } from '../../../../abstract_syntax_tree/statement/branch/while-statement-ast.ts';
import { ContinueStatementAst, type ContinueStatementAstData } from '../../../../abstract_syntax_tree/statement/single/continue-statement-ast.ts';
import { PgslValidatorProcessor } from '../../../pgsl-validator-processor.ts';

/**
 * Validation processor of ContinueStatementAst.
 */
export class ContinueStatementAstValidationProcessor extends PgslValidatorProcessor<ContinueStatementAst> {
    /**
     * The target syntax tree constructor that this processor handles.
     */
    public get target(): typeof ContinueStatementAst {
        return ContinueStatementAst;
    }

    /**
     * Validates the PGSL continue statement syntax tree.
     * 
     * @param _pData - The syntax tree data to validate.
     */
    protected override onValidate(_pData: ContinueStatementAstData): void {
        // Only in Loops
        if (!this.stackContains(WhileStatementAst) && !this.stackContains(DoWhileStatementAst) && !this.stackContains(ForStatementAst)) {
            this.pushIncident('Continue statement can only be used within loops.');
        }
    }
}
