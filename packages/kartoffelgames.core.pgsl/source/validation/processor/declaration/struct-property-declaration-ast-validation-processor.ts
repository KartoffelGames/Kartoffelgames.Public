import { StructPropertyDeclarationAst, type StructPropertyDeclarationAstData } from '../../../abstract_syntax_tree/declaration/struct-property-declaration-ast.ts';
import { AttributeListAst } from '../../../abstract_syntax_tree/general/attribute-list-ast.ts';
import { type BasePgslType, BasePgslTypeKind } from '../../../abstract_syntax_tree/type/definition/base-pgsl-type.ts';
import { PgslVectorType } from '../../../abstract_syntax_tree/type/definition/pgsl-vector-type.ts';
import { PgslValidatorProcessor } from '../../pgsl-validator-processor.ts';

/**
 * Validation processor of StructPropertyDeclarationAst.
 */
export class StructPropertyDeclarationAstValidationProcessor extends PgslValidatorProcessor<StructPropertyDeclarationAst> {
    /**
     * The target syntax tree constructor that this processor handles.
     */
    public get target(): typeof StructPropertyDeclarationAst {
        return StructPropertyDeclarationAst;
    }

    /**
     * Validates the PGSL struct property declaration syntax tree.
     *
     * @param pData - The syntax tree data to validate.
     */
    protected override onValidate(pData: StructPropertyDeclarationAstData): void {
        // Validate the child attribute list.
        this.validateAst(pData.attributes);

        // Validate the child type declaration.
        this.validateAst(pData.typeDeclaration);

        // TODO: Validate that the property name is a valid WGSL identifier: not a WGSL keyword or reserved word (the lexer lets fn, override, non_coherent and noncoherent through) and not starting with two underscores (new).
        // TODO: Validate that the property name does not contain the reserved name part __GENERIC__ (new).

        const lType: BasePgslType = pData.typeDeclaration.data.type;

        // Validate that the property type is concrete.
        if (!lType.isKind(BasePgslTypeKind.Concrete)) {
            this.pushIncident(`Property type must be concrete.`);
        }

        // Validate that the property type is plain.
        if (!lType.isKind(BasePgslTypeKind.Plain)) {
            this.pushIncident(`Property type must be plain.`);
        }

        // TODO: Validate that the property type is no Array with a param-sized length (new).
        // TODO: Validate that the property type is no struct without a fixed footprint, so a struct that ends in a runtime-sized Array is never nested into another struct (new).

        // Validate that a property with a Location attribute has a numeric scalar or numeric vector type, so int, uint, float, float16 or a Vector of them.
        if (pData.attributes.hasAttribute(AttributeListAst.attributeNames.location)) {
            // Get vector component type of property or the unchanged type when its not a vector.
            const lComponentType: BasePgslType = (() => {
                if (lType instanceof PgslVectorType) {
                    return lType.componentType;
                }

                return lType;
            })();

            // Must be a numberic or a numeric vector.
            if (!lComponentType.isKind(BasePgslTypeKind.Numeric)) {
                this.pushIncident(`Location attribute can only be applied to numeric scalar or numeric vector types.`);
            }
        }

        // Validate that the Size parameter is a positive integer.
        if (pData.meta.size !== undefined && (!Number.isInteger(pData.meta.size) || pData.meta.size <= 0)) {
            this.pushIncident(`Size attribute parameter must be a positive integer.`);
        }

        // TODO: Validate that the Size parameter is at least the byte size of the property type (new).
        // TODO: Validate that a property with a Size attribute has no runtime-sized Array type, as WGSL only allows Size on a creation-fixed footprint while param-sized Arrays and structs without a fixed footprint are already rejected as property types above (new).

        // Validate that the Align parameter is a positive integer.
        const lAlignmentIsPositiveInteger: boolean = pData.meta.alignment !== undefined && Number.isInteger(pData.meta.alignment) && pData.meta.alignment > 0;
        if (pData.meta.alignment !== undefined && !lAlignmentIsPositiveInteger) {
            this.pushIncident(`Align attribute parameter must be a positive integer.`);
        }

        // Validate that the Align parameter is a power of two.
        if (pData.meta.alignment !== undefined && lAlignmentIsPositiveInteger && (pData.meta.alignment & (pData.meta.alignment - 1)) !== 0) {
            this.pushIncident(`Align attribute parameter must be a power of two.`);
        }

        // TODO: Validate that the Align parameter is a multiple of the alignment of the property type (new).


        // Validate that the BlendSource parameter is either 0 or 1.
        if (typeof pData.meta.blendSrc === 'undefined' && pData.meta.blendSrc !== 0 && pData.meta.blendSrc !== 1) {
            this.pushIncident(`Blend source attribute parameter must be either zero or one.`);
        }

        if (!pData.attributes.hasAttribute(AttributeListAst.attributeNames.location)) {
            // Validate that a property with a BlendSource attribute also has a Location attribute.
            if (pData.attributes.hasAttribute(AttributeListAst.attributeNames.blendSource)) {
                this.pushIncident(`Blend source attribute is only valid when location attribute is set.`);
            }

            // Validate that a property with an Interpolate attribute also has a Location attribute.
            if (pData.attributes.hasAttribute(AttributeListAst.attributeNames.interpolate)) {
                this.pushIncident(`Interpolate attribute is only valid when location attribute is set.`);
            }
        }

        // TODO: Validate that the Interpolate sampling fits the interpolate type: first or either for flat, center, centroid or sample for perspective and linear (new).
    }
}
