import { VariableDeclarationAst, type VariableDeclarationAstData } from '../../../abstract_syntax_tree/declaration/variable-declaration-ast.ts';
import { type BasePgslType, BasePgslTypeKind } from '../../../abstract_syntax_tree/type/definition/base-pgsl-type.ts';
import { PgslTextureType } from '../../../abstract_syntax_tree/type/definition/pgsl-texture-type.ts';
import { PgslDeclarationType } from '../../../enum/pgsl-declaration-type.enum.ts';
import { PgslValueFixedState } from '../../../enum/pgsl-value-fixed-state.ts';
import { PgslValidatorProcessor } from '../../pgsl-validator-processor.ts';

/**
 * Validation processor of VariableDeclarationAst.
 */
export class VariableDeclarationAstValidationProcessor extends PgslValidatorProcessor<VariableDeclarationAst> {
    /**
     * The target syntax tree constructor that this processor handles.
     */
    public get target(): typeof VariableDeclarationAst {
        return VariableDeclarationAst;
    }

    /**
     * Validates the PGSL variable declaration syntax tree.
     *
     * @param pData - The syntax tree data to validate.
     */
    protected override onValidate(pData: VariableDeclarationAstData): void {
        // Validate the child attribute list.
        this.validateAst(pData.attributes);

        // Validate the child type declaration.
        this.validateAst(pData.typeDeclaration);

        // Validate the child initializer expression when it is set.
        if (pData.expression) {
            this.validateAst(pData.expression);
        }

        // TODO: Validate that the variable name is a valid WGSL identifier: not a WGSL keyword or reserved word (the lexer lets fn, override, non_coherent and noncoherent through) and not starting with two underscores (new).
        // TODO: Validate that the variable name is not a WGSL predeclared type, enumerant or built-in function name like f32, vec3, read or min, which the variable would shadow in the whole transpiled module (new).
        // TODO: Validate that the variable name does not contain the reserved name part __GENERIC__ (new).

        // Validate that the initializer type converts to the declared type.
        if (pData.expression && pData.expression.data.resolveType.conversionRankTo(pData.type) === Number.POSITIVE_INFINITY) {
            this.pushIncident(`Initializing value has incompatible type.`);
        }

        // TODO: Validate that a constant initializer value is representable in the declared type, e.g. no negative value for uint and no value outside the range of int, uint, float or float16 (new).

        // Validate that the declaration keyword is one of the module scope declaration types. Every other rule depends on a module scope declaration type.
        const lModuleDeclarationTypes: Array<PgslDeclarationType> = Object.values(VariableDeclarationAst.declarationType);
        if (!lModuleDeclarationTypes.includes(pData.declarationType)) {
            this.pushIncident(`Declaration type "${pData.declarationType}" can not be used for module scope variable declarations.`);
            return;
        }

        this.validateDeclaration(pData);
    }

    /**
     * Validate declaration based on its components.
     * 
     * @param pData - The syntax tree data to validate.
     */
    private validateDeclaration(pData: VariableDeclarationAstData): void {
        const lType: BasePgslType = pData.type;

        // A bunch of specific validation function to easy build a validation for each declaration type.
        const lMustBeConstructible = () => {
            if (!lType.isKind(BasePgslTypeKind.Constructible)) {
                this.pushIncident(`The type of declaration type "${pData.declarationType}" must be constructible.`);
            }
        };
        const lMustBeScalar = () => {
            if (!lType.isKind(BasePgslTypeKind.Scalar)) {
                this.pushIncident(`The type of declaration type "${pData.declarationType}" must be a scalar type.`);
            }
        };
        const lMustHaveAnInitializer = () => {
            if (!pData.expression) {
                this.pushIncident(`Declaration type "${pData.declarationType}" must have an initializer.`);
            }
        };
        const lMustNotHaveAnInitializer = () => {
            if (pData.expression) {
                this.pushIncident(`Declaration type "${pData.declarationType}" must not have an initializer.`);
            }
        };
        const lMustBeHostShareable = () => {
            if (!lType.isKind(BasePgslTypeKind.HostShareable)) {
                this.pushIncident(`The type of declaration type "${pData.declarationType}" must be host shareable.`);
            }
        };
        const lMustHaveFixedFootprint = () => {
            if (!lType.isKind(BasePgslTypeKind.FixedFootprint)) {
                this.pushIncident(`The type of declaration type "${pData.declarationType}" must have a fixed footprint.`);
            }
        };
        const lExpressionMustBeConst = () => {
            if (pData.expression && pData.expression.data.fixedState !== PgslValueFixedState.Constant) {
                this.pushIncident(`The expression of declaration type "${pData.declarationType}" must be a constant expression.`);
            }
        };
        const lMustBePlain = () => {
            if (!lType.isKind(BasePgslTypeKind.Plain)) {
                this.pushIncident(`The type of declaration type "${pData.declarationType}" must be a plain type.`);
                return;
            }
        };
        const lAllowedAttributes = (pAllowedAttributeList: Array<{ name: string, required: boolean; }>) => {
            // Sort into required and optional attributes.
            const lRequiredAttributes: Set<string> = new Set<string>();
            const lOptionalAttributes: Set<string> = new Set<string>();
            for (const lAttribute of pAllowedAttributeList) {
                if (lAttribute.required) {
                    lRequiredAttributes.add(lAttribute.name);
                } else {
                    lOptionalAttributes.add(lAttribute.name);
                }
            }

            // Iterate over all attributes defined and check if they are allowed.
            for (const lAttributeName of pData.attributes.data.attributes.keys()) {
                if (lRequiredAttributes.has(lAttributeName)) {
                    // Required attribute is present.
                    lRequiredAttributes.delete(lAttributeName);
                } else if (lOptionalAttributes.has(lAttributeName)) {
                    continue;
                } else {
                    // Unknown attribute is present.
                    this.pushIncident(`Declaration type "${pData.declarationType}" does not allow attribute "${lAttributeName}".`);
                }
            }

            // Check if all required attributes are present.
            for (const lRequiredAttributeName of lRequiredAttributes) {
                this.pushIncident(`Declaration type "${pData.declarationType}" requires attribute "${lRequiredAttributeName}".`);
            }
        };

        switch (pData.declarationType) {
            case PgslDeclarationType.Const: {
                lMustBeConstructible();
                lMustHaveAnInitializer();
                lExpressionMustBeConst();
                lAllowedAttributes([]);
                break;
            }
            case PgslDeclarationType.Storage: {
                lMustNotHaveAnInitializer();

                // When storage is a texture no host shareable restrictions apply.
                switch (true) {
                    case lType instanceof PgslTextureType: {
                        // Must be a storage texture.
                        if (!PgslTextureType.isStorageTextureType(lType.textureType)) {
                            this.pushIncident(`The type of declaration type "${pData.declarationType}" must be a storage texture type.`);
                        }
                        break;
                    }
                    default: {
                        // Only apply to plain types.
                        lMustBeHostShareable();
                    }
                }

                // Uniform require a [GroupBinding] attribute.
                lAllowedAttributes([
                    { name: 'GroupBinding', required: true },
                    { name: 'AccessMode', required: false },
                ]);
                break;
            }
            case PgslDeclarationType.Uniform: {
                // When its a texture or sampler, no other type restrictions apply.
                switch (true) {
                    case lType.isKind(BasePgslTypeKind.Sampler): {
                        break;
                    }
                    case lType instanceof PgslTextureType: {
                        if (PgslTextureType.isStorageTextureType(lType.textureType)) {
                            this.pushIncident(`Storage textures are not allowed in uniform declarations.`);
                        }
                        break;
                    }
                    default: {
                        // Only apply to plain types.
                        lMustBeConstructible();
                        lMustBeHostShareable();
                    }
                }

                lMustNotHaveAnInitializer();

                // Uniform require a [GroupBinding] attribute.
                lAllowedAttributes([
                    { name: 'GroupBinding', required: true },
                    { name: 'AccessMode', required: false },
                ]);
                break;
            }
            case PgslDeclarationType.Workgroup: {
                lMustHaveFixedFootprint();
                lMustBePlain();
                lAllowedAttributes([]);
                break;
            }
            case PgslDeclarationType.Private: {
                lMustBeConstructible();
                lAllowedAttributes([]);
                break;
            }
            case PgslDeclarationType.Param: {
                lMustBeConstructible();
                lMustBeScalar();
                lMustHaveAnInitializer();
                lAllowedAttributes([]);
                break;
            }
            default: {
                // Unknown declaration type.
                this.pushIncident(`Declaration type "${pData.declarationType}" can not be used for module scope variable declarations.`);
            }
        }
    }
}
