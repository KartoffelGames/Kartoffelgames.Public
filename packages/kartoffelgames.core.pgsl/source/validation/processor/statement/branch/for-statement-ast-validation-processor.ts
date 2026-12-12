import { ForStatementAst, type ForStatementAstData } from '../../../../abstract_syntax_tree/statement/branch/for-statement-ast.ts';
import { AssignmentStatementAst } from '../../../../abstract_syntax_tree/statement/execution/assignment-statement-ast.ts';
import { FunctionCallStatementAst } from '../../../../abstract_syntax_tree/statement/execution/function-call-statement-ast.ts';
import { IncrementDecrementStatementAst } from '../../../../abstract_syntax_tree/statement/execution/increment-decrement-statement-ast.ts';
import { PgslBooleanType } from '../../../../abstract_syntax_tree/type/definition/pgsl-boolean-type.ts';
import { PgslDeclarationType } from '../../../../enum/pgsl-declaration-type.enum.ts';
import { PgslValidatorProcessor } from '../../../pgsl-validator-processor.ts';

/**
 * Validation processor of ForStatementAst.
 */
export class ForStatementAstValidationProcessor extends PgslValidatorProcessor<ForStatementAst> {
    /**
     * The target syntax tree constructor that this processor handles.
     */
    public get target(): typeof ForStatementAst {
        return ForStatementAst;
    }

    /**
     * Validates the PGSL for statement syntax tree.
     * 
     * @param pData - The syntax tree data to validate.
     */
    protected override onValidate(pData: ForStatementAstData): void {
        // Validate the child init declaration when present.
        if (pData.init) {
            this.validateAst(pData.init);

            // Variable must be a let
            if (pData.init.data.declarationType !== PgslDeclarationType.Let) {
                this.pushIncident('Initial of for loops must be a let declaration.', pData.init);
            }
        }

        // Validate the child condition expression when present.
        if (pData.expression) {
            this.validateAst(pData.expression);

            // Expression must be a boolean.
            if (pData.expression.data.resolveType.conversionRankTo(new PgslBooleanType()) === Number.POSITIVE_INFINITY) {
                this.pushIncident('Expression of for loops must resolve into a boolean.', pData.expression);
            }
        }

        // Validate the child update statement when present.
        if (pData.update) {
            this.validateAst(pData.update);

            // Update statement must be an assignment, an increment or decrement or a function call statement.
            if (!(pData.update instanceof AssignmentStatementAst) && !(pData.update instanceof IncrementDecrementStatementAst) && !(pData.update instanceof FunctionCallStatementAst)) {
                this.pushIncident('For update statement must be either an assignment, increment or function statement.', pData.update);
            }
        }

        // Validate the child block.
        this.validateAst(pData.block);

        // TODO: Validate that the recorded behavior of the block of a for loop without a condition contains Break or Return, where a break that targets a nested switch or loop does not count, as WGSL rejects a loop with an empty behavior (new).
    }
}
