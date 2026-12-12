import { DoWhileStatementAst } from '../../../../abstract_syntax_tree/statement/branch/do-while-statement-ast.ts';
import { ForStatementAst } from '../../../../abstract_syntax_tree/statement/branch/for-statement-ast.ts';
import { SwitchStatementAst } from '../../../../abstract_syntax_tree/statement/branch/switch-statement-ast.ts';
import { WhileStatementAst } from '../../../../abstract_syntax_tree/statement/branch/while-statement-ast.ts';
import { BreakStatementAst, type BreakStatementAstData } from '../../../../abstract_syntax_tree/statement/single/break-statement-ast.ts';
import { PgslValidatorProcessor } from '../../../pgsl-validator-processor.ts';

/**
 * Validation processor of BreakStatementAst.
 */
export class BreakStatementAstValidationProcessor extends PgslValidatorProcessor<BreakStatementAst> {
    /**
     * The target syntax tree constructor that this processor handles.
     */
    public get target(): typeof BreakStatementAst {
        return BreakStatementAst;
    }

    /**
     * Validates the PGSL break statement syntax tree.
     * 
     * @param _pData - The syntax tree data to validate.
     */
    protected override onValidate(_pData: BreakStatementAstData): void {
        // Only in Loops and switch.
        if (!this.stackContains(WhileStatementAst) && !this.stackContains(DoWhileStatementAst) && !this.stackContains(ForStatementAst) && !this.stackContains(SwitchStatementAst)) {
            this.pushIncident('Break statement can only be used within loops or switch statements.');
        }
    }
}
