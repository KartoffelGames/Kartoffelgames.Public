import { SwitchStatementAst, type SwitchStatementAstData } from '../../../../abstract_syntax_tree/statement/branch/switch-statement-ast.ts';
import type { BasePgslType } from '../../../../abstract_syntax_tree/type/definition/base-pgsl-type.ts';
import { PgslNumericType } from '../../../../abstract_syntax_tree/type/definition/pgsl-numeric-type.ts';
import { PgslValueFixedState } from '../../../../enum/pgsl-value-fixed-state.ts';
import { PgslValidatorProcessor } from '../../../pgsl-validator-processor.ts';

/**
 * Validation processor of SwitchStatementAst.
 */
export class SwitchStatementAstValidationProcessor extends PgslValidatorProcessor<SwitchStatementAst> {
    /**
     * The target syntax tree constructor that this processor handles.
     */
    public get target(): typeof SwitchStatementAst {
        return SwitchStatementAst;
    }

    /**
     * Validates the PGSL switch statement syntax tree.
     * 
     * @param pData - The syntax tree data to validate.
     */
    protected override onValidate(pData: SwitchStatementAstData): void {
        // Validate the child switch expression.
        this.validateAst(pData.expression);

        const lCastableIntoInteger = (pType: BasePgslType) => {
            const lSignedIntegerType = this.types.create(PgslNumericType, PgslNumericType.typeName.signedInteger);
            const lUnsignedIntegerType = this.types.create(PgslNumericType, PgslNumericType.typeName.unsignedInteger);
            return pType.conversionRankTo(lSignedIntegerType) !== Number.POSITIVE_INFINITY || pType.conversionRankTo(lUnsignedIntegerType) !== Number.POSITIVE_INFINITY;
        };

        // Expression resolve type must be a unsigned integer.
        if (!lCastableIntoInteger(pData.expression.data.resolveType)) {
            this.pushIncident('Switch expression must resolve into a unsigned integer.', pData.expression);
        }

        const lSelectorValues: Set<number> = new Set<number>();

        // Validate each case.
        for (const lCase of pData.cases) {
            // Validate any case value.
            for (const lCaseValue of lCase.cases) {
                // Validate case value.
                this.validateAst(lCaseValue);

                // Check for duplicate case values.
                if (typeof lCaseValue.data.constantValue === 'number') {
                    if (lSelectorValues.has(lCaseValue.data.constantValue)) {
                        this.pushIncident('Duplicate case value found.', lCaseValue);
                    }

                    lSelectorValues.add(lCaseValue.data.constantValue);
                }

                // Must be number type.
                if (!lCastableIntoInteger(lCaseValue.data.resolveType)) {
                    this.pushIncident('Case expression must be of a unsigned integer type.', lCaseValue);
                }

                // Cases must be constant.
                if (lCaseValue.data.fixedState !== PgslValueFixedState.Constant) {
                    this.pushIncident('Case expression must be a constant.', lCaseValue);
                }
            }

            // Validate case block.
            this.validateAst(lCase.block);
        }

        // Validate the child default block.
        this.validateAst(pData.default);

        // TODO: Validate that the switch expression and all case values convert to one common type int or uint, so a uint switch expression rejects a 1i case value (new).
        // TODO: Validate that every constant case value is representable in that common type, e.g. no negative case value for a uint switch expression (new).
    }
}
