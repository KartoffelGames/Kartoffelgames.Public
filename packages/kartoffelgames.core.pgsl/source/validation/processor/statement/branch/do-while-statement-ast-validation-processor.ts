import { DoWhileStatementAst, type DoWhileStatementAstData } from '../../../../abstract_syntax_tree/statement/branch/do-while-statement-ast.ts';
import { PgslBooleanType } from '../../../../abstract_syntax_tree/type/definition/pgsl-boolean-type.ts';
import { PgslValidatorProcessor } from '../../../pgsl-validator-processor.ts';

/**
 * Validation processor of DoWhileStatementAst.
 */
export class DoWhileStatementAstValidationProcessor extends PgslValidatorProcessor<DoWhileStatementAst> {
    /**
     * The target syntax tree constructor that this processor handles.
     */
    public get target(): typeof DoWhileStatementAst {
        return DoWhileStatementAst;
    }

    /**
     * Validates the PGSL do while statement syntax tree.
     * 
     * @param pData - The syntax tree data to validate.
     */
    protected override onValidate(pData: DoWhileStatementAstData): void {
        // Validate the child block.
        this.validateAst(pData.block);

        // Validate the child condition expression.
        this.validateAst(pData.expression);

        // Expression must be a boolean.
        if (pData.expression.data.resolveType.conversionRankTo(new PgslBooleanType()) === Number.POSITIVE_INFINITY) {
            this.pushIncident('Expression of do-while loops must resolve into a boolean.', pData.expression);
        }
    }
}
