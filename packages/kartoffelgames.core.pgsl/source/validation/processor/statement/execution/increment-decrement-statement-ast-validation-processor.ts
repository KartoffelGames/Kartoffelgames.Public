import { IncrementDecrementStatementAst, type IncrementDecrementStatementAstData } from '../../../../abstract_syntax_tree/statement/execution/increment-decrement-statement-ast.ts';
import { PgslOperator } from '../../../../enum/pgsl-operator.enum.ts';
import { PgslValueFixedState } from '../../../../enum/pgsl-value-fixed-state.ts';
import { PgslValidatorProcessor } from '../../../pgsl-validator-processor.ts';

/**
 * Validation processor of IncrementDecrementStatementAst.
 */
export class IncrementDecrementStatementAstValidationProcessor extends PgslValidatorProcessor<IncrementDecrementStatementAst> {
    /**
     * The target syntax tree constructor that this processor handles.
     */
    public get target(): typeof IncrementDecrementStatementAst {
        return IncrementDecrementStatementAst;
    }

    /**
     * Validates the PGSL increment decrement statement syntax tree.
     * 
     * @param pData - The syntax tree data to validate.
     */
    protected override onValidate(pData: IncrementDecrementStatementAstData): void {
        // Validate the child expression.
        this.validateAst(pData.expression);

        // Create list of all increment and decrement operations.
        const lIncrementDecrementOperatorList: Array<PgslOperator> = [
            PgslOperator.Increment,
            PgslOperator.Decrement
        ];

        // Validate operator.
        if (!lIncrementDecrementOperatorList.includes(pData.operator)) {
            this.pushIncident(`Invalid increment or decrement operator "${pData.operator}".`);
        }

        // Must be a storage.
        if (!pData.expression.data.isStorage) {
            this.pushIncident('Increment or decrement expression must be applied to a storage expression');
        }

        // Shouldnt be a const value.
        if (pData.expression.data.fixedState !== PgslValueFixedState.Variable) {
            this.pushIncident(`Increment or decrement expression must be a variable`);
        }

        // TODO: Validate that the memory behind the expression is writable, which rejects uniform variables and storage variables without AccessMode read_write, also when reached through a pointer (new).
        // TODO: Validate that the type of the expression is int or uint, as WGSL only increments and decrements concrete integer scalars (new).
    }
}
