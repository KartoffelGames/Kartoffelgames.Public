import { AssignmentStatementAst, type AssignmentStatementAstData } from '../../../../abstract_syntax_tree/statement/execution/assignment-statement-ast.ts';
import { PgslValueFixedState } from '../../../../enum/pgsl-value-fixed-state.ts';
import { PgslValidatorProcessor } from '../../../pgsl-validator-processor.ts';

/**
 * Validation processor of AssignmentStatementAst.
 */
export class AssignmentStatementAstValidationProcessor extends PgslValidatorProcessor<AssignmentStatementAst> {
    /**
     * The target syntax tree constructor that this processor handles.
     */
    public get target(): typeof AssignmentStatementAst {
        return AssignmentStatementAst;
    }

    /**
     * Validates the PGSL assignment statement syntax tree.
     * 
     * @param pData - The syntax tree data to validate.
     */
    protected override onValidate(pData: AssignmentStatementAstData): void {
        // Validate the child variable expression.
        this.validateAst(pData.variable);

        // Validate the child assigned expression.
        this.validateAst(pData.expression);

        // Must be a storage.
        if (!pData.variable.data.isStorage) {
            this.pushIncident('Assignment statement must be applied to a storage expression.', pData.variable);
        }

        // Validate that it is not a constant.
        if (pData.variable.data.fixedState !== PgslValueFixedState.Variable) {
            this.pushIncident('Assignment statement must be applied to a variable.', pData.variable);
        }

        // TODO: Validate that the memory behind the variable expression is writable, which rejects uniform variables and storage variables without AccessMode read_write, also when reached through a pointer (new).
        // TODO: Validate that the type of the variable expression is constructible, which rejects assigning whole runtime-sized arrays, textures, samplers and pointers (new).
        // TODO: Report "Arithmetic operation not supported for <variable type> and <assigned type>." for +=, -=, *=, /= and %=, or "Bit operation not supported for <variable type> and <assigned type>." for &=, |=, ^=, <<= and >>=, when the recorded result type of the compound assignment is poison.
        // TODO: Validate that the right side of <<= and >>= is a uint when the variable is a scalar and a Vector of uint with the same component count when the variable is a vector.
        // TODO: Validate that a constant right side of <<= and >>= is not negative.
        // TODO: Validate that a constant right side of <<= and >>= is less than 32, the bit width of int and uint (new).
        // TODO: Validate that a constant right side of /= and %= is not zero when the variable is an int, a uint or a Vector of them (new).

        // Validate that it has the same value.
        if (pData.resultType.conversionRankTo(pData.variable.data.resolveType) === Number.POSITIVE_INFINITY) {
            this.pushIncident(`Can't assign a different type to a variable.`, pData.expression);
        }

        // TODO: Validate that a constant assigned value of an operator other than <<= and >>= is representable in the type of the variable or of its components, e.g. no negative value for uint and no value outside the range of int, uint, float or float16 (new).
    }
}
