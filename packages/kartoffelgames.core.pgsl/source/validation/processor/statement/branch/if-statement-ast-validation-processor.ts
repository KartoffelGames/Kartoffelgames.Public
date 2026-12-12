import { IfStatementAst, type IfStatementAstData } from '../../../../abstract_syntax_tree/statement/branch/if-statement-ast.ts';
import { PgslBooleanType } from '../../../../abstract_syntax_tree/type/definition/pgsl-boolean-type.ts';
import { PgslValidatorProcessor } from '../../../pgsl-validator-processor.ts';

/**
 * Validation processor of IfStatementAst.
 */
export class IfStatementAstValidationProcessor extends PgslValidatorProcessor<IfStatementAst> {
    /**
     * The target syntax tree constructor that this processor handles.
     */
    public get target(): typeof IfStatementAst {
        return IfStatementAst;
    }

    /**
     * Validates the PGSL if statement syntax tree.
     * 
     * @param pData - The syntax tree data to validate.
     */
    protected override onValidate(pData: IfStatementAstData): void {
        // Validate the child condition expression.
        this.validateAst(pData.expression);

        // Validate the child block.
        this.validateAst(pData.block);

        // Validate the child else block or else-if statement when present.
        if (pData.else) {
            this.validateAst(pData.else);
        }

        // Expression must be a boolean.
        if (pData.expression.data.resolveType.conversionRankTo(new PgslBooleanType()) === Number.POSITIVE_INFINITY) {
            this.pushIncident('Expression of if must resolve into a boolean.', pData.expression);
        }
    }
}
