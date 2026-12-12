import { StructDeclarationAst, type StructDeclarationAstData } from '../../../abstract_syntax_tree/declaration/struct-declaration-ast.ts';
import type { StructPropertyDeclarationAst } from '../../../abstract_syntax_tree/declaration/struct-property-declaration-ast.ts';
import { BasePgslTypeKind } from '../../../abstract_syntax_tree/type/definition/base-pgsl-type.ts';
import { PgslValidatorProcessor } from '../../pgsl-validator-processor.ts';

/**
 * Validation processor of StructDeclarationAst.
 */
export class StructDeclarationAstValidationProcessor extends PgslValidatorProcessor<StructDeclarationAst> {
    /**
     * The target syntax tree constructor that this processor handles.
     */
    public get target(): typeof StructDeclarationAst {
        return StructDeclarationAst;
    }

    /**
     * Validates the PGSL struct declaration syntax tree.
     *
     * @param pData - The syntax tree data to validate.
     */
    protected override onValidate(pData: StructDeclarationAstData): void {
        // Validate the child attribute list.
        this.validateAst(pData.attributes);

        // TODO: Validate that the struct name is a valid WGSL identifier: not a WGSL keyword or reserved word (the lexer lets fn, override, non_coherent and noncoherent through) and not starting with two underscores (new).
        // TODO: Validate that the struct name is not a WGSL predeclared type, enumerant or built-in function name like f32, vec3, read or min, which the struct would shadow in the whole transpiled module (new).
        // TODO: Validate that the struct name does not contain the reserved name part __GENERIC__ (new).

        // Validate that the struct has at least one property.
        if (pData.properties.length === 0) {
            this.pushIncident(`Struct must have at least one property.`);
        }

        // Buffers for validating dublicates.
        const lPropertyNames: Set<string> = new Set<string>();
        const lLocationNames: Set<string> = new Set<string>();

        // Validate every child property.
        for (let lIndex: number = 0; lIndex < pData.properties.length; lIndex++) {
            const lProperty: StructPropertyDeclarationAst = pData.properties[lIndex];

            // Validate property.
            this.validateAst(lProperty);

            // Validate dublicate propert names.
            if (lPropertyNames.has(lProperty.data.name)) {
                this.pushIncident(`Property name '${lProperty.data.name}' is already used in struct '${pData.name}'.`, lProperty);
            }
            lPropertyNames.add(lProperty.data.name);

            // Only last property is allowed to be variable but then the struct is no longer fixed.
            if (lIndex !== (pData.properties.length - 1) && !lProperty.data.typeDeclaration.data.type.isKind(BasePgslTypeKind.FixedFootprint)) {
                this.pushIncident(`Only the last property of a struct can have a variable length.`, lProperty);
            }

            // Validate dublicate location attributes.
            const lLocationName: string | undefined = lProperty.data.meta.locationName;
            if (lLocationName !== undefined) {
                if (lLocationNames.has(lLocationName)) {
                    this.pushIncident(`Location name '${lLocationName}' is already used in struct '${pData.name}'.`, lProperty);
                }
                lLocationNames.add(lLocationName);
            }
        }

        // TODO: Validate that a struct with a BlendSource property has exactly two Location properties, one with BlendSource 0 and one with BlendSource 1 (new).
        // TODO: Validate that both Location properties of a struct with a BlendSource property have the same type (new).
    }
}
