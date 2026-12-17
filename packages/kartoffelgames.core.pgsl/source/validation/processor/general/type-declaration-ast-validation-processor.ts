import { TypeDeclarationAst, type TypeDeclarationAstData, type TypeDeclarationAstSource } from '../../../abstract_syntax_tree/general/type-declaration-ast.ts';
import type { IExpressionAst } from '../../../abstract_syntax_tree/expression/i-expression-ast.interface.ts';
import { type BasePgslType, BasePgslTypeKind } from '../../../abstract_syntax_tree/type/definition/base-pgsl-type.ts';
import { PgslBuildInType } from '../../../abstract_syntax_tree/type/definition/pgsl-build-in-type.ts';
import { PgslNumericType } from '../../../abstract_syntax_tree/type/definition/pgsl-numeric-type.ts';
import { PgslTextureType, type PgslTextureTypeName } from '../../../abstract_syntax_tree/type/definition/pgsl-texture-type.ts';
import { PgslValueFixedState } from '../../../enum/pgsl-value-fixed-state.ts';
import { PgslAccessModeEnum } from '../../../feature_set/enum/pgsl-access-mode-enum.ts';
import { PgslTexelFormatEnum } from '../../../feature_set/enum/pgsl-texel-format-enum.ts';
import { PgslValidatorProcessor } from '../../pgsl-validator-processor.ts';
import { PgslVoidType } from "../../../abstract_syntax_tree/type/definition/pgsl-void-type.ts";
import { PgslPointerType } from "../../../abstract_syntax_tree/type/definition/pgsl-pointer-type.ts";
import { PgslStructType } from "../../../abstract_syntax_tree/type/definition/pgsl-struct-type.ts";
import { PgslEnumType } from "../../../abstract_syntax_tree/type/definition/pgsl-enum-type.ts";
import { PgslStringType } from "../../../abstract_syntax_tree/type/definition/pgsl-string-type.ts";
import { PgslVectorType } from "../../../abstract_syntax_tree/type/definition/pgsl-vector-type.ts";
import { PgslMatrixType } from "../../../abstract_syntax_tree/type/definition/pgsl-matrix-type.ts";
import { PgslArrayType } from "../../../abstract_syntax_tree/type/definition/pgsl-array-type.ts";
import { PgslSamplerType } from "../../../abstract_syntax_tree/type/definition/pgsl-sampler-type.ts";
import { PgslInvalidType } from "../../../abstract_syntax_tree/type/definition/pgsl-invalid-type.ts";
import { PgslAliasType } from "../../../abstract_syntax_tree/type/definition/pgsl-alias-type.ts";

/**
 * Validation processor of TypeDeclarationAst.
 */
export class TypeDeclarationAstValidationProcessor extends PgslValidatorProcessor<TypeDeclarationAst> {
    /**
     * The target syntax tree constructor that this processor handles.
     */
    public get target(): typeof TypeDeclarationAst {
        return TypeDeclarationAst;
    }

    /**
     * Validates the PGSL type declaration syntax tree.
     *
     * @param pData - The syntax tree data to validate.
     */
    protected override onValidate(pData: TypeDeclarationAstData): void {
        // Type declarations created from an already resolved type are not written in code.
        const lSource: TypeDeclarationAstSource | undefined = pData.source;
        if (!lSource) {
            return;
        }

        // Validate the child type declaration or expression of each template argument. Includes the referenced type declaration of a pointer.
        for (const lTemplate of lSource.templates) {
            this.validateAst(lTemplate);
        }

        switch (lSource.kind) {
            case PgslPointerType: {
                // Only storable types can be referenced by pointers.
                const lReferencedTypeDeclaration: TypeDeclarationAst | IExpressionAst = lSource.templates[0];
                if (lReferencedTypeDeclaration instanceof TypeDeclarationAst && !lReferencedTypeDeclaration.data.type.isKind(BasePgslTypeKind.Storable)) {
                    this.pushIncident('Referenced types of pointers need to be storable');
                }

                // TODO: Validate that the type referenced by a pointer is no pointer, texture or sampler, which PGSL marks as storable while WGSL has no pointer to a pointer and no pointer type for texture or sampler memory, so *Texture2d<float> and *P with alias P = *float are rejected (new).
                break;
            }
            case PgslVoidType: {
                // Void should not have any templates.
                if (lSource.templates.length > 0) {
                    this.pushIncident(`Void type can't have template parameters.`);
                }
                break;
            }
            case PgslStructType: {
                // Structs should not have any templates.
                if (lSource.templates.length > 0) {
                    this.pushIncident(`Structs can't have templates values.`);
                }
                break;
            }
            case PgslAliasType: {
                // No templates allowed.
                if (lSource.templates.length > 0) {
                    this.pushIncident(`Alias can't have templates values.`);
                }
                break;
            }
            case PgslEnumType: {
                // Enums should not have any templates.
                if (lSource.templates.length > 0) {
                    this.pushIncident(`Enum can't have templates values.`);
                }
                break;
            }
            case PgslBuildInType: {
                // Only one template allowed.
                if (lSource.templates.length > 1) {
                    this.pushIncident(`Build-in type supports only a single template value.`);
                }

                // Build in types support only a single expression parameter.
                const lTemplate: TypeDeclarationAst | IExpressionAst | undefined = lSource.templates[0];
                if (lTemplate instanceof TypeDeclarationAst) {
                    this.pushIncident(`Build-in type template must be a expression.`);
                }

                // TODO: Validate that build-in types other than ClipDistances have no template argument (new).

                // Only clip distance needs validation.
                if (lSource.typeName === PgslBuildInType.typeName.clipDistances) {
                    // Template must be provided for ClipDistances.
                    if (!lTemplate || lTemplate instanceof TypeDeclarationAst) {
                        this.pushIncident(`Clip distance built-in template value must have a value expression.`);
                    } else {
                        // Template needs to be a constant.
                        if (lTemplate.data.fixedState < PgslValueFixedState.Constant) {
                            this.pushIncident(`Clip distance built-in template value must be a constant.`);
                        }

                        // Template needs to be a signed or unsigned integer.
                        const lConvertsToSignedInteger: boolean = lTemplate.data.resolveType.conversionRankTo(new PgslNumericType(PgslNumericType.typeName.signedInteger)) !== Number.POSITIVE_INFINITY;
                        const lConvertsToUnsignedInteger: boolean = lTemplate.data.resolveType.conversionRankTo(new PgslNumericType(PgslNumericType.typeName.unsignedInteger)) !== Number.POSITIVE_INFINITY;
                        if (!lConvertsToSignedInteger && !lConvertsToUnsignedInteger) {
                            this.pushIncident(`Clip distance built-in template value must be an integer.`);
                        }
                    }

                    // TODO: Validate that the ClipDistances template value is between 1 and 8 (new).
                }
                break;
            }
            case PgslNumericType: {
                // Numerics should not have any templates.
                if (lSource.templates.length > 0) {
                    this.pushIncident(`Numeric can't have templates values.`);
                }
                break;
            }
            case PgslNumericType: {
                // Boolean should not have any templates.
                if (lSource.templates.length > 0) {
                    this.pushIncident(`Boolean can't have templates values.`);
                }
                break;
            }
            case PgslStringType: {
                // String should not have any templates.
                if (lSource.templates.length > 0) {
                    this.pushIncident(`String type can't have template parameters.`);
                }

                // String should never be used directly.
                this.pushIncident(`String type can't be explicit defined.`);
                break;
            }
            case PgslVectorType: {
                // Validate vector type.
                if (lSource.templates.length !== 1) {
                    this.pushIncident(`Vector types need a single template type.`);
                }

                // Validate template parameter. A missing template is already reported.
                const lComponentTypeDeclaration: TypeDeclarationAst | IExpressionAst | undefined = lSource.templates[0];
                if (!lComponentTypeDeclaration) {
                    break;
                }
                if (!(lComponentTypeDeclaration instanceof TypeDeclarationAst)) {
                    this.pushIncident(`Vector template parameter needs to be a type definition.`);
                    break;
                }

                // A vector can only be composed of scalar components.
                if (!lComponentTypeDeclaration.data.type.isKind(BasePgslTypeKind.Scalar)) {
                    this.pushIncident(`Vector component type must be a scalar type.`);
                }
                break;
            }
            case PgslMatrixType: {
                // Validate matrix type.
                if (lSource.templates.length !== 1) {
                    this.pushIncident(`Matrix types need a single template type.`);
                }

                // Validate template parameter. A missing template is already reported.
                const lComponentTypeDeclaration: TypeDeclarationAst | IExpressionAst | undefined = lSource.templates[0];
                if (!lComponentTypeDeclaration) {
                    break;
                }
                if (!(lComponentTypeDeclaration instanceof TypeDeclarationAst)) {
                    this.pushIncident(`Matrix template parameter needs to be a type definition.`);
                    break;
                }

                // A matrix can only be composed of floating point components.
                if (!lComponentTypeDeclaration.data.type.isKind(BasePgslTypeKind.Float)) {
                    this.pushIncident(`Matrix component type must be a floating point type.`);
                }
                break;
            }
            case PgslSamplerType: {
                // Sampler should not have any templates.
                if (lSource.templates.length > 0) {
                    this.pushIncident(`Sampler type can't have template parameters.`);
                }
                break;
            }
            case PgslArrayType: {
                // Arrays need at least one type parameter.
                if (lSource.templates.length < 1) {
                    this.pushIncident(`Arrays need at least one template parameter`);
                }

                // But not more than two parameter.
                if (lSource.templates.length > 2) {
                    this.pushIncident(`Arrays supports only two template parameter.`);
                }

                // First template needs to be a type.
                if (!(lSource.templates[0] instanceof TypeDeclarationAst)) {
                    this.pushIncident(`First array template parameter must be a type.`);
                }

                // TODO: Validate that the Array element type is a scalar, a vector, a matrix, an Array with a constant length or a struct with a fixed footprint, so no runtime-sized or param-sized Array, texture, sampler, pointer, void or string (new).

                // Second length parameter.
                if (lSource.templates.length > 1) {
                    const lLengthTemplate: TypeDeclarationAst | IExpressionAst = lSource.templates[1];
                    if (lLengthTemplate instanceof TypeDeclarationAst) {
                        this.pushIncident(`Array length template must be a expression.`);
                    } else {
                        // Length expression must be a signed or unsigned integer scalar.
                        const lConvertsToSignedInteger: boolean = lLengthTemplate.data.resolveType.conversionRankTo(new PgslNumericType(PgslNumericType.typeName.signedInteger)) !== Number.POSITIVE_INFINITY;
                        const lConvertsToUnsignedInteger: boolean = lLengthTemplate.data.resolveType.conversionRankTo(new PgslNumericType(PgslNumericType.typeName.unsignedInteger)) !== Number.POSITIVE_INFINITY;
                        if (!lConvertsToSignedInteger && !lConvertsToUnsignedInteger) {
                            this.pushIncident(`Array length expression must be of integer type.`, lLengthTemplate);
                        }

                        // Length expression must be constant or a pipeline parameter constant.
                        if (lLengthTemplate.data.fixedState < PgslValueFixedState.PipelineCreationFixed) {
                            this.pushIncident(`Array length expression must be a constant expression.`, lLengthTemplate);
                        }
                    }
                }

                // TODO: Validate that a constant Array length is greater than zero (new).
                break;
            }
            case PgslTextureType: {
                const lTextureTypeName: PgslTextureTypeName = lSource.typeName as PgslTextureTypeName;

                // Sampled textures are declared with the type they sample.
                if (PgslTextureType.isSampledTextureType(lTextureTypeName)) {
                    // Validate texture template.
                    if (lSource.templates.length !== 1) {
                        this.pushIncident(`Texture type "${lTextureTypeName}" needs a single template type.`);
                    }

                    // Validate template parameter. A missing template is already reported.
                    const lSampledTypeDeclaration: TypeDeclarationAst | IExpressionAst | undefined = lSource.templates[0];
                    if (!lSampledTypeDeclaration) {
                        break;
                    }
                    if (!(lSampledTypeDeclaration instanceof TypeDeclarationAst)) {
                        this.pushIncident(`Texture template parameter needs to be a type definition.`);
                        break;
                    }

                    // Only 32 bit concrete numeric scalars can be sampled.
                    const lSampledType: BasePgslType = lSampledTypeDeclaration.data.type;
                    const lSampleable: boolean = lSampledType.isKind(BasePgslTypeKind.Numeric) && (lSampledType.isKind(BasePgslTypeKind.Float32) || lSampledType.isKind(BasePgslTypeKind.SignedInteger) || lSampledType.isKind(BasePgslTypeKind.UnsignedInteger));
                    if (!lSampleable) {
                        this.pushIncident(`Texture sampled type must be a float, int or uint type.`);
                    }
                    break;
                }

                // Storage textures are declared with a texel format and an access mode.
                if (PgslTextureType.isStorageTextureType(lTextureTypeName)) {
                    // Validate texture templates.
                    if (lSource.templates.length !== 2) {
                        this.pushIncident(`Texture type "${lTextureTypeName}" needs a texel format and an access mode template.`);
                    }

                    // Read a template value from a constant string expression. A missing template is already reported.
                    const lReadStringTemplate = (pTemplateIndex: number): string | null => {
                        const lTemplate: TypeDeclarationAst | IExpressionAst | undefined = lSource.templates[pTemplateIndex];
                        if (!lTemplate) {
                            return null;
                        }

                        if (lTemplate instanceof TypeDeclarationAst) {
                            this.pushIncident(`Texture template parameter ${pTemplateIndex + 1} must be a string value expression.`);
                            return null;
                        }

                        if (!lTemplate.data.resolveType.isKind(BasePgslTypeKind.String) || typeof lTemplate.data.constantValue !== 'string') {
                            this.pushIncident(`Texture template parameter ${pTemplateIndex + 1} must be a string value expression.`);
                            return null;
                        }

                        return lTemplate.data.constantValue;
                    };

                    // Validate texel format.
                    const lFormatValue: string | null = lReadStringTemplate(0);
                    if (lFormatValue !== null && !PgslTexelFormatEnum.containsValue(lFormatValue)) {
                        this.pushIncident(`Unknown texel format: "${lFormatValue}".`);
                    }

                    // Validate access mode.
                    const lAccessValue: string | null = lReadStringTemplate(1);
                    if (lAccessValue !== null && !PgslAccessModeEnum.containsValue(lAccessValue)) {
                        this.pushIncident(`Unknown access mode: "${lAccessValue}".`);
                    }
                    break;
                }

                // Depth and external textures have no templates and always sample floats.
                if (lSource.templates.length > 0) {
                    this.pushIncident(`Texture type "${lTextureTypeName}" can't have template parameters.`);
                }
                break;
            }
            case PgslInvalidType: {
                // Type not found.
                this.pushIncident(`Typename "${lSource.typeName}" not defined.`);
                break;
            }
        }
    }
}
