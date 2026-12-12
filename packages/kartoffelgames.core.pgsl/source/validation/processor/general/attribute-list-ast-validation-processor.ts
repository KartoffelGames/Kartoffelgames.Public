import { AbstractSyntaxTree } from '../../../abstract_syntax_tree/abstract-syntax-tree.ts';
import type { IExpressionAst } from '../../../abstract_syntax_tree/expression/i-expression-ast.interface.ts';
import { AttributeDefinitionInformation, AttributeDefinitionNumberParameter, AttributeDefinitionStringParameter, AttributeListAst, AttributeListAstDataAttribute, type AttributeListAstData, type PgslAttributeName } from '../../../abstract_syntax_tree/general/attribute-list-ast.ts';
import type { BasePgslType } from '../../../abstract_syntax_tree/type/definition/base-pgsl-type.ts';
import { PgslNumericType } from '../../../abstract_syntax_tree/type/definition/pgsl-numeric-type.ts';
import { PgslStringType } from '../../../abstract_syntax_tree/type/definition/pgsl-string-type.ts';
import { PgslValueFixedState } from '../../../enum/pgsl-value-fixed-state.ts';
import { PgslValidatorProcessor } from '../../pgsl-validator-processor.ts';

/**
 * Validation processor of AttributeListAst.
 */
export class AttributeListAstValidationProcessor extends PgslValidatorProcessor<AttributeListAst> {
    /**
     * The target syntax tree constructor that this processor handles.
     */
    public get target(): typeof AttributeListAst {
        return AttributeListAst;
    }

    /**
     * Validates the PGSL attribute list syntax tree.
     *
     * @param pData - The syntax tree data to validate.
     */
    protected override onValidate(pData: AttributeListAstData): void {
        // Validate each parameter expression of each attribute.
        for (const lAttribute of pData.attributeList) {
            for (const lParameter of lAttribute.parameters) {
                this.validateAst(lParameter);
            }
        }

        // Must be attached to a declaration. The declaration should be the next parent.
        const lAttachedSyntaxTree: AbstractSyntaxTree | null = this.stackContains(AbstractSyntaxTree);
        if (!lAttachedSyntaxTree) {
            this.pushIncident(`Attribute list is not attached to a declaration.`);
            return;
        }

        // Validate each attribute.
        for (const lAttribute of pData.attributeList) {
            // Check if attribute has a definition.
            if (!AttributeListAst.validAttributes.has(lAttribute.name as PgslAttributeName)) {
                this.pushIncident(`Attribute "${lAttribute.name}" is not a valid attribute.`);
                continue;
            }

            // Read the attribute definition.
            const lAttributeDefinition: AttributeDefinitionInformation | undefined = AttributeListAst.validAttributes.get(lAttribute.name as PgslAttributeName)!;

            // Check if parent type is correct.
            if (lAttributeDefinition.enforcedParentType) {
                if (!(lAttachedSyntaxTree instanceof lAttributeDefinition.enforcedParentType)) {
                    this.pushIncident(`Attribute "${lAttribute.name}" is not attached to a valid parent type.`);
                }
            }

            // TODO: Validate that attributes without a parameter definition (Invariant, Vertex and Fragment) have no parameters (new).

            // Search for parameter definition that matches the given parameter count. Attributes without parameter definitions have no parameters to validate.
            const lParameterDefinitions = (lAttributeDefinition.parameterTypes.length > 0) ? lAttributeDefinition.parameterTypes.find(pEntry => pEntry.length === lAttribute.parameters.length) : [];
            if (!lParameterDefinitions) {
                this.pushIncident(`Attribute "${lAttribute.name}" has invalid number of parameters.`);
                continue;
            }

            this.validateParameters(lAttribute, lParameterDefinitions);
        }

        // TODO: Validate that no attribute except Meta occurs more than once in the list (new).
    }

    /**
     * Validate a attributes parameters.
     * 
     * @param pAttribute - Attribute AST.
     * @param pParameterDefinitions - All available parameters.
     */
    private validateParameters(pAttribute: AttributeListAstDataAttribute, pParameterDefinitions: Array<AttributeDefinitionNumberParameter | AttributeDefinitionStringParameter>): void {
        // Match every single template parameter.
        for (let lIndex = 0; lIndex < pParameterDefinitions.length; lIndex++) {
            const lExpectedTemplateType = pParameterDefinitions[lIndex];
            const lAttributeParameterAst: IExpressionAst = pAttribute.parameters[lIndex];

            // Read and get the actual attribute parameter.
            const lActualAttributeParameterType: BasePgslType = lAttributeParameterAst.data.resolveType;

            // Validate based on expected template type.
            if ('values' in lExpectedTemplateType) { // String or enum.
                // String parameter must be constants.
                if (lAttributeParameterAst.data.fixedState < PgslValueFixedState.Constant) {
                    this.pushIncident(`Attribute "${pAttribute.name}" parameter ${lIndex} must be a constant expression.`, lAttributeParameterAst);
                    continue;
                }

                // Not a string parameter.
                if (!(lActualAttributeParameterType instanceof PgslStringType)) {
                    this.pushIncident(`Attribute "${pAttribute.name}" parameter ${lIndex} must be a string.`, lAttributeParameterAst);
                    continue;
                }

                // Not a constant string parameter.
                if (typeof lAttributeParameterAst.data.constantValue !== 'string') {
                    this.pushIncident(`Attribute "${pAttribute.name}" parameter ${lIndex} must be a constant string.`, lAttributeParameterAst);
                    continue;
                }

                // Check if parameter value matches one of the expected values, if any are defined.
                if (lExpectedTemplateType.values.length > 0 && !lExpectedTemplateType.values.includes(lAttributeParameterAst.data.constantValue)) {
                    this.pushIncident(`Attribute "${pAttribute.name}" parameter ${lIndex} has an invalid value.`, lAttributeParameterAst);
                }
            } else if ('type' in lExpectedTemplateType) { // Number
                // Not a number parameter.
                if (!(lActualAttributeParameterType instanceof PgslNumericType)) {
                    this.pushIncident(`Attribute "${pAttribute.name}" parameter ${lIndex} must be a number.`, lAttributeParameterAst);
                    continue;
                }

                // Check if parameter type matches expected type.
                if (lActualAttributeParameterType.conversionRankTo(new PgslNumericType(lExpectedTemplateType.type)) === Number.POSITIVE_INFINITY) {
                    this.pushIncident(`Attribute "${pAttribute.name}" parameter ${lIndex} must be of type ${lExpectedTemplateType.type}.`, lAttributeParameterAst);
                }

                // Check fixed state is same or higher than expected.
                if (lAttributeParameterAst.data.fixedState < lExpectedTemplateType.state) {
                    this.pushIncident(`Attribute "${pAttribute.name}" parameter ${lIndex} has the wrong fixed state.`, lAttributeParameterAst);
                }
            }
        }
    }
}
