import { WhileStatementAst, type WhileStatementAstData } from '../../../../abstract_syntax_tree/statement/branch/while-statement-ast.ts';
import { PgslBooleanType } from '../../../../abstract_syntax_tree/type/definition/pgsl-boolean-type.ts';
import { PgslValidatorProcessor } from '../../../pgsl-validator-processor.ts';

/**
 * Validation processor of WhileStatementAst.
 */
export class WhileStatementAstValidationProcessor extends PgslValidatorProcessor<WhileStatementAst> {
    /**
     * The target syntax tree constructor that this processor handles.
     */
    public get target(): typeof WhileStatementAst {
        return WhileStatementAst;
    }

    /**
     * Validates the PGSL while statement syntax tree.
     * 
     * @param pData - The syntax tree data to validate.
     */
    protected override onValidate(pData: WhileStatementAstData): void {
        // Validate the child condition expression.
        this.validateAst(pData.expression);

        // Validate the child block.
        this.validateAst(pData.block);

        // Expression must be a boolean.
        if (pData.expression.data.resolveType.conversionRankTo(new PgslBooleanType()) === Number.POSITIVE_INFINITY) {
            this.pushIncident('Expression of while loops must resolve into a boolean.', pData.expression);
        }
    }
}
