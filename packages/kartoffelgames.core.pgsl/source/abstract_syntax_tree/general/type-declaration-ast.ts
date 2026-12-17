import type { ExpressionCst, VariableNameExpressionCst } from '../../concrete_syntax_tree/expression.type.ts';
import type { TypeDeclarationCst } from '../../concrete_syntax_tree/general.type.ts';
import { type PgslAccessMode, PgslAccessModeEnum } from '../../feature_set/enum/pgsl-access-mode-enum.ts';
import { type PgslTexelFormat, PgslTexelFormatEnum } from '../../feature_set/enum/pgsl-texel-format-enum.ts';
import type { AbstractSyntaxTreeContext } from '../abstract-syntax-tree-context.ts';
import { AbstractSyntaxTree } from '../abstract-syntax-tree.ts';
import { AliasDeclarationAst } from '../declaration/alias-declaration-ast.ts';
import { EnumDeclarationAst } from '../declaration/enum-declaration-ast.ts';
import { StructDeclarationAst } from '../declaration/struct-declaration-ast.ts';
import { ExpressionAstBuilder } from '../expression/expression-ast-builder.ts';
import type { IExpressionAst } from '../expression/i-expression-ast.interface.ts';
import type { ISyntaxTreeContextItem } from '../i-syntax-tree-context-item.interface.ts';
import { BasePgslType } from '../type/definition/base-pgsl-type.ts';
import { PgslAliasType } from "../type/definition/pgsl-alias-type.ts";
import { PgslArrayType } from '../type/definition/pgsl-array-type.ts';
import { PgslBooleanType } from '../type/definition/pgsl-boolean-type.ts';
import { PgslBuildInType, type PgslBuildInTypeName } from '../type/definition/pgsl-build-in-type.ts';
import { PgslEnumType } from "../type/definition/pgsl-enum-type.ts";
import { PgslInvalidType } from '../type/definition/pgsl-invalid-type.ts';
import { PgslMatrixType } from '../type/definition/pgsl-matrix-type.ts';
import { PgslNumericType } from '../type/definition/pgsl-numeric-type.ts';
import { PgslPointerType } from '../type/definition/pgsl-pointer-type.ts';
import { PgslSamplerType } from '../type/definition/pgsl-sampler-type.ts';
import { PgslStringType } from '../type/definition/pgsl-string-type.ts';
import { PgslStructType } from '../type/definition/pgsl-struct-type.ts';
import { PgslTextureType, type PgslTextureTypeName } from '../type/definition/pgsl-texture-type.ts';
import { PgslVectorType } from '../type/definition/pgsl-vector-type.ts';
import { PgslVoidType } from '../type/definition/pgsl-void-type.ts';

/**
 * PGSL base type definition.
 */
export class TypeDeclarationAst extends AbstractSyntaxTree<TypeDeclarationCst, TypeDeclarationAstData> {
    /**
     * Process this syntax tree node and its children.
     * Only traces the templates as they are the only children.
     *
     * @param pContext - Ast build context.
     * @param pCst - Cst data.
     */
    protected override onProcess(pContext: AbstractSyntaxTreeContext, pCst: TypeDeclarationCst): TypeDeclarationAstData {
        // Resolve the type together with the kind it is resolved as and its template arguments.
        const lResolvedType: TypeDeclarationAstResolvedType = this.resolveType(pContext, pCst);

        // How the type is written in code.
        const lSource: TypeDeclarationAstSource = {
            kind: lResolvedType.kind,
            typeName: pCst.typeName,
            templates: lResolvedType.templates
        };

        // Build-in types are declared with their underlying type and only keep their name for the declaration.
        if (lResolvedType.type instanceof PgslBuildInType) {
            return {
                type: lResolvedType.type.underlyingType,
                buildIn: lResolvedType.type.typename,
                source: lSource
            };
        }

        return {
            type: lResolvedType.type,
            source: lSource
        };
    }

    /**
     * Build all template arguments of a type.
     * Templates at expression positions are read as expressions when possible, any other template is read as it is written.
     *
     * @param pContext - Ast build context.
     * @param pRawTemplate - Type template.
     * @param pExpressionIndices - Template positions that are read as expressions.
     *
     * @returns the processed template arguments.
     */
    private buildTemplates(pContext: AbstractSyntaxTreeContext, pRawTemplate: TypeDeclarationAstTemplateList, pExpressionIndices: Array<number> = []): Array<TypeDeclarationAst | IExpressionAst> {
        return pRawTemplate.map((pTemplate: TypeDeclarationAstTemplate, pIndex: number): TypeDeclarationAst | IExpressionAst => {
            // Read template as expression when its position expects one.
            if (pExpressionIndices.includes(pIndex)) {
                const lTemplateExpression: ExpressionCst | null = this.resolveTemplateAsExpression(pTemplate);
                if (lTemplateExpression) {
                    return ExpressionAstBuilder.build(lTemplateExpression).process(pContext);
                }
            }

            // Type declarations are read as types.
            if (pTemplate.type === 'TypeDeclaration') {
                return new TypeDeclarationAst(pTemplate).process(pContext);
            }

            return ExpressionAstBuilder.build(pTemplate).process(pContext);
        });
    }

    /**
     * Try to resolve raw type as alias type.
     *
     * @param pRawName - Type raw name.
     * @param pRawTemplate - Type template.
     * @param pMeta - Type definition meta data.
     */
    private resolveAlias(pContext: AbstractSyntaxTreeContext, pRawName: string, pRawTemplate: TypeDeclarationAstTemplateList): TypeDeclarationAstResolvedType | null {
        // Resolve alias
        const lAlias: ISyntaxTreeContextItem | null = pContext.getScopeItem(pRawName);
        if (!(lAlias instanceof AliasDeclarationAst)) {
            return null;
        }

        return {
            kind: PgslAliasType,
            type: pContext.types.create(PgslAliasType, lAlias),
            templates: this.buildTemplates(pContext, pRawTemplate)
        };
    }

    /**
     * Try to resolve raw type as array type.
     *
     * @param pRawName - Type raw name.
     * @param pRawTemplate - Type template.
     * @param pMeta - Type definition meta data.
     */
    private resolveArray(pContext: AbstractSyntaxTreeContext, pRawName: string, pRawTemplate: TypeDeclarationAstTemplateList): TypeDeclarationAstResolvedType | null {
        // Resolve array type.
        if (pRawName !== PgslArrayType.typeName.array) {
            return null;
        }

        // Build templates. The second template is the length expression.
        const lTemplates: Array<TypeDeclarationAst | IExpressionAst> = this.buildTemplates(pContext, pRawTemplate, [1]);

        // Build array definition.
        const lType: BasePgslType = (() => {
            // First template needs to be a type.
            const lTypeTemplate: TypeDeclarationAst | IExpressionAst | undefined = lTemplates[0];
            if (!(lTypeTemplate instanceof TypeDeclarationAst)) {
                return new PgslInvalidType();
            }

            // Second optional length parameter.
            const lLengthTemplate: TypeDeclarationAst | IExpressionAst | undefined = lTemplates[1];
            const lLengthParameter: IExpressionAst | null = (lLengthTemplate && !(lLengthTemplate instanceof TypeDeclarationAst)) ? lLengthTemplate : null;

            return new PgslArrayType(lTypeTemplate.data.type, lLengthParameter);
        })();

        return {
            kind: PgslArrayType,
            type: lType,
            templates: lTemplates
        };
    }

    /**
     * Try to resolve raw type as boolean type.
     *
     * @param pRawName - Type raw name.
     * @param pRawTemplate - Type template.
     * @param pMeta - Type definition meta data.
     */
    private resolveBoolean(pContext: AbstractSyntaxTreeContext, pRawName: string, pRawTemplate: TypeDeclarationAstTemplateList): TypeDeclarationAstResolvedType | null {
        // Resolve boolean type.
        if (pRawName !== PgslBooleanType.typeName.boolean) {
            return null;
        }

        return {
            kind: PgslBooleanType,
            type: new PgslBooleanType(),
            templates: this.buildTemplates(pContext, pRawTemplate)
        };
    }

    /**
     * Try to resolve raw type as build in value.
     *
     * @param pRawName - Type raw name.
     * @param pRawTemplate - Type template.
     * @param pMeta - Type definition meta data.
     */
    private resolveBuildIn(pContext: AbstractSyntaxTreeContext, pRawName: string, pRawTemplate: TypeDeclarationAstTemplateList): TypeDeclarationAstResolvedType | null {
        // Try to resolve type name.
        if (!Object.values(PgslBuildInType.typeName).includes(pRawName as any)) {
            return null;
        }

        const lBuildInTypeName: PgslBuildInTypeName = pRawName as any;

        // Build templates. Build in types support only a single expression parameter.
        const lTemplates: Array<TypeDeclarationAst | IExpressionAst> = this.buildTemplates(pContext, pRawTemplate, [0]);

        // Read template expression.
        const lTemplate: TypeDeclarationAst | IExpressionAst | undefined = lTemplates[0];
        const lTemplateExpression: IExpressionAst | null = (lTemplate && !(lTemplate instanceof TypeDeclarationAst)) ? lTemplate : null;

        // Build BuildInType definition. It is split into its underlying type and name after the type is resolved.
        return {
            kind: PgslBuildInType,
            type: new PgslBuildInType(lBuildInTypeName, lTemplateExpression),
            templates: lTemplates
        };
    }

    /**
     * Try to resolve raw type as enum type.
     *
     * @param pRawName - Type raw name.
     * @param pRawTemplate - Type template.
     * @param pMeta - Type definition meta data.
     */
    private resolveEnum(pContext: AbstractSyntaxTreeContext, pRawName: string, pRawTemplate: TypeDeclarationAstTemplateList): TypeDeclarationAstResolvedType | null {
        // Resolve enum.
        const lEnum: ISyntaxTreeContextItem | null = pContext.getScopeItem(pRawName);
        if (!(lEnum instanceof EnumDeclarationAst)) {
            return null;
        }

        return {
            kind: PgslEnumType,
            type: lEnum.data.valuesType,
            templates: this.buildTemplates(pContext, pRawTemplate)
        };
    }

    /**
     * Try to resolve raw type as matrix value.
     *
     * @param pRawName - Type raw name.
     * @param pRawTemplate - Type template.
     * @param pMeta - Type definition meta data.
     */
    private resolveMatrix(pContext: AbstractSyntaxTreeContext, pRawName: string, pRawTemplate: TypeDeclarationAstTemplateList): TypeDeclarationAstResolvedType | null {
        // Try to resolve type name.
        if (!Object.values(PgslMatrixType.typeName).includes(pRawName as any)) {
            return null;
        }

        // Build templates.
        const lTemplates: Array<TypeDeclarationAst | IExpressionAst> = this.buildTemplates(pContext, pRawTemplate);

        // Build matrix definition.
        const lType: BasePgslType = (() => {
            // Template parameter needs to be the component type.
            const lComponentTypeDeclaration: TypeDeclarationAst | IExpressionAst | undefined = lTemplates[0];
            if (!(lComponentTypeDeclaration instanceof TypeDeclarationAst)) {
                return new PgslInvalidType();
            }

            const [lColumns, lRows] = PgslMatrixType.dimensionsOf(pRawName as any);

            return new PgslMatrixType(lColumns, lRows, lComponentTypeDeclaration.data.type);
        })();

        return {
            kind: PgslMatrixType,
            type: lType,
            templates: lTemplates
        };
    }

    /**
     * Try to resolve raw type as numeric value.
     *
     * @param pRawName - Type raw name.
     * @param pRawTemplate - Type template.
     * @param pMeta - Type definition meta data.
     */
    private resolveNumeric(pContext: AbstractSyntaxTreeContext, pRawName: string, pRawTemplate: TypeDeclarationAstTemplateList): TypeDeclarationAstResolvedType | null {
        // Try to resolve type name.
        if (!Object.values(PgslNumericType.typeName).includes(pRawName as any)) {
            return null;
        }

        // Build numeric definition.
        return {
            kind: PgslNumericType,
            type: new PgslNumericType(pRawName as any),
            templates: this.buildTemplates(pContext, pRawTemplate)
        };
    }

    /**
     * Try to resolve raw type as pointer value.
     *
     * @param pRawName - Type raw name.
     * @param pCst - Cst data of type declaration.
     * @param pRawTemplate - Type template.
     * @param pMeta - Type definition meta data.
     */
    private resolvePointer(pContext: AbstractSyntaxTreeContext, pCst: TypeDeclarationCst, pRawName: string, pRawTemplate: TypeDeclarationAstTemplateList): TypeDeclarationAstResolvedType {
        // Create none pointer type definition.
        const lConcreteTypeDeclaration: TypeDeclarationCst = {
            type: 'TypeDeclaration',
            range: pCst.range,
            typeName: pRawName,
            template: pRawTemplate,
            isPointer: false
        };

        // Create a new type declaration without pointer.
        const lComponentTypeDeclaration: TypeDeclarationAst = new TypeDeclarationAst(lConcreteTypeDeclaration).process(pContext);

        // Build pointer type definition. The referenced type declaration is its only template.
        return {
            kind: PgslPointerType,
            type: new PgslPointerType(lComponentTypeDeclaration.data.type),
            templates: [lComponentTypeDeclaration]
        };
    }

    /**
     * Try to resolve raw type as sampler value.
     *
     * @param pRawName - Type raw name.
     * @param pRawTemplate - Type template.
     * @param pMeta - Type definition meta data.
     */
    private resolveSampler(pContext: AbstractSyntaxTreeContext, pRawName: string, pRawTemplate: TypeDeclarationAstTemplateList): TypeDeclarationAstResolvedType | null {
        // Try to resolve type name.
        if (pRawName !== PgslSamplerType.typeName.sampler && pRawName !== PgslSamplerType.typeName.samplerComparison) {
            return null;
        }

        // Build numeric definition.
        return {
            kind: PgslSamplerType,
            type: new PgslSamplerType(pRawName === PgslSamplerType.typeName.samplerComparison),
            templates: this.buildTemplates(pContext, pRawTemplate)
        };
    }

    /**
     * Try to resolve raw type as string type.
     *
     * @param pRawName - Type raw name.
     * @param pRawTemplate - Type template.
     * @param pMeta - Type definition meta data.
     */
    private resolveString(pContext: AbstractSyntaxTreeContext, pRawName: string, pRawTemplate: TypeDeclarationAstTemplateList): TypeDeclarationAstResolvedType | null {
        // Resolve string type.
        if (pRawName !== PgslStringType.typeName.string) {
            return null;
        }

        return {
            kind: PgslStringType,
            type: new PgslStringType(),
            templates: this.buildTemplates(pContext, pRawTemplate)
        };
    }

    /**
     * Try to resolve raw type as struct type.
     *
     * @param pRawName - Type raw name.
     * @param pRawTemplate - Type template.
     * @param pMeta - Type definition meta data.
     */
    private resolveStruct(pContext: AbstractSyntaxTreeContext, pRawName: string, pRawTemplate: TypeDeclarationAstTemplateList): TypeDeclarationAstResolvedType | null {
        // Resolve struct
        const lStruct: ISyntaxTreeContextItem | null = pContext.getScopeItem(pRawName);
        if (!(lStruct instanceof StructDeclarationAst)) {
            return null;
        }

        // Create new struct type definition.
        return {
            kind: PgslStructType,
            type: new PgslStructType(lStruct),
            templates: this.buildTemplates(pContext, pRawTemplate)
        };
    }

    /**
     * Read a template value that should be an expression.
     * If it cant be read or converted to an expression, null is returned.
     *
     * @param pTemplate - Template value.
     *
     * @returns the template value as expression, or null when it can only be a type.
     */
    private resolveTemplateAsExpression(pTemplate: TypeDeclarationAstTemplate | undefined): ExpressionCst | null {
        // Missing template values are no expression.
        if (!pTemplate) {
            return null;
        }

        // Expressions are used as they are.
        if (pTemplate.type !== 'TypeDeclaration') {
            return pTemplate;
        }

        // Variable name is also read like a plain type declaration, try to convert it.

        // Only a plain name can also be the name of a value.
        if (pTemplate.isPointer || pTemplate.template.length > 0) {
            return null;
        }

        const lVariableName: VariableNameExpressionCst = {
            type: 'VariableNameExpression',
            range: pTemplate.range,
            variableName: pTemplate.typeName
        };

        return lVariableName;
    }

    /**
     * Try to resolve raw type as texture value.
     *
     * @param pRawName - Type raw name.
     * @param pRawTemplate - Type template.
     * @param pMeta - Type definition meta data.
     */
    private resolveTexture(pContext: AbstractSyntaxTreeContext, pRawName: string, pRawTemplate: TypeDeclarationAstTemplateList): TypeDeclarationAstResolvedType | null {
        // Try to resolve type name.
        if (!Object.values(PgslTextureType.typeName).includes(pRawName as any)) {
            return null;
        }

        const lTextureTypeName: PgslTextureTypeName = pRawName as PgslTextureTypeName;

        // Sampled textures are declared with the type they sample.
        if (PgslTextureType.isSampledTextureType(lTextureTypeName)) {
            // Build templates.
            const lTemplates: Array<TypeDeclarationAst | IExpressionAst> = this.buildTemplates(pContext, pRawTemplate);

            // Build texture definition.
            const lType: BasePgslType = (() => {
                // Template parameter needs to be the sampled type.
                const lSampledTypeDeclaration: TypeDeclarationAst | IExpressionAst | undefined = lTemplates[0];
                if (!(lSampledTypeDeclaration instanceof TypeDeclarationAst)) {
                    return new PgslInvalidType();
                }

                return new PgslTextureType(lTextureTypeName, lSampledTypeDeclaration.data.type, null);
            })();

            return {
                kind: PgslTextureType,
                type: lType,
                templates: lTemplates
            };
        }

        // Storage textures are declared with a texel format and an access mode.
        if (PgslTextureType.isStorageTextureType(lTextureTypeName)) {
            // Build templates. Texel format and access mode are both expressions.
            const lTemplates: Array<TypeDeclarationAst | IExpressionAst> = this.buildTemplates(pContext, pRawTemplate, [0, 1]);

            // Read a template value from a constant string expression.
            const lReadStringTemplate = (pTemplateIndex: number): string | null => {
                const lTemplate: TypeDeclarationAst | IExpressionAst | undefined = lTemplates[pTemplateIndex];
                if (!lTemplate || lTemplate instanceof TypeDeclarationAst) {
                    return null;
                }

                if (typeof lTemplate.data.constantValue !== 'string') {
                    return null;
                }

                return lTemplate.data.constantValue;
            };

            // Read texel format.
            let lFormat: PgslTexelFormat = PgslTexelFormatEnum.VALUES.Bgra8unorm;
            const lFormatValue: string | null = lReadStringTemplate(0);
            if (lFormatValue !== null && PgslTexelFormatEnum.containsValue(lFormatValue)) {
                lFormat = lFormatValue;
            }

            // Read access mode.
            let lAccess: PgslAccessMode = PgslAccessModeEnum.VALUES.Read;
            const lAccessValue: string | null = lReadStringTemplate(1);
            if (lAccessValue !== null && PgslAccessModeEnum.containsValue(lAccessValue)) {
                lAccess = lAccessValue;
            }

            // Storage textures sample the channel type of their texel format.
            const lSampledType: PgslNumericType = new PgslNumericType(PgslTexelFormatEnum.texelNumericType(lFormat));

            return {
                kind: PgslTextureType,
                type: new PgslTextureType(lTextureTypeName, lSampledType, { format: lFormat, access: lAccess }),
                templates: lTemplates
            };
        }

        // Depth and external textures have no templates and always sample floats.
        return {
            kind: PgslTextureType,
            type: new PgslTextureType(lTextureTypeName, new PgslNumericType(PgslNumericType.typeName.float32), null),
            templates: this.buildTemplates(pContext, pRawTemplate)
        };
    }

    /**
     * Resolve the type definition based on the current trace context.
     *
     * @param pContext - Trace to use for type resolution.
     *
     * @returns Resolved type.
     */
    private resolveType(pContext: AbstractSyntaxTreeContext, pCst: TypeDeclarationCst): TypeDeclarationAstResolvedType {
        // Type to pointer.
        if (pCst.isPointer) {
            return this.resolvePointer(pContext, pCst, pCst.typeName, pCst.template);
        }

        let lResolvedType: TypeDeclarationAstResolvedType | null = null;

        // Try to parse to void type.
        if ((lResolvedType = this.resolveVoid(pContext, pCst.typeName, pCst.template)) !== null) {
            return lResolvedType;
        }

        // Try to parse to struct type.
        if ((lResolvedType = this.resolveStruct(pContext, pCst.typeName, pCst.template)) !== null) {
            return lResolvedType;
        }

        // Try to parse alias type.
        if ((lResolvedType = this.resolveAlias(pContext, pCst.typeName, pCst.template)) !== null) {
            return lResolvedType;
        }

        // Try to parse enum type.
        if ((lResolvedType = this.resolveEnum(pContext, pCst.typeName, pCst.template)) !== null) {
            return lResolvedType;
        }

        // Try to parse build in type.
        if ((lResolvedType = this.resolveBuildIn(pContext, pCst.typeName, pCst.template)) !== null) {
            return lResolvedType;
        }

        // Try to parse numeric type.
        if ((lResolvedType = this.resolveNumeric(pContext, pCst.typeName, pCst.template)) !== null) {
            return lResolvedType;
        }

        // Try to parse boolean type.
        if ((lResolvedType = this.resolveBoolean(pContext, pCst.typeName, pCst.template)) !== null) {
            return lResolvedType;
        }

        // Try to parse string type.
        if ((lResolvedType = this.resolveString(pContext, pCst.typeName, pCst.template)) !== null) {
            return lResolvedType;
        }

        // Try to parse vector type.
        if ((lResolvedType = this.resolveVector(pContext, pCst.typeName, pCst.template)) !== null) {
            return lResolvedType;
        }

        // Try to parse matrix type.
        if ((lResolvedType = this.resolveMatrix(pContext, pCst.typeName, pCst.template)) !== null) {
            return lResolvedType;
        }

        // Try to parse sampler type.
        if ((lResolvedType = this.resolveSampler(pContext, pCst.typeName, pCst.template)) !== null) {
            return lResolvedType;
        }

        // Try to parse array type.
        if ((lResolvedType = this.resolveArray(pContext, pCst.typeName, pCst.template)) !== null) {
            return lResolvedType;
        }

        // Try to parse texture type.
        if ((lResolvedType = this.resolveTexture(pContext, pCst.typeName, pCst.template)) !== null) {
            return lResolvedType;
        }

        // Type not found.
        return {
            kind: PgslInvalidType,
            type: new PgslInvalidType(),
            templates: this.buildTemplates(pContext, pCst.template)
        };
    }

    /**
     * Try to resolve raw type as vector value.
     *
     * @param pRawName - Type raw name.
     * @param pRawTemplate - Type template.
     * @param pMeta - Type definition meta data.
     */
    private resolveVector(pContext: AbstractSyntaxTreeContext, pRawName: string, pRawTemplate: TypeDeclarationAstTemplateList): TypeDeclarationAstResolvedType | null {
        // Try to resolve type name.
        if (!Object.values(PgslVectorType.typeName).includes(pRawName as any)) {
            return null;
        }

        const lVectorDimension: number = (() => {
            switch (pRawName) {
                case PgslVectorType.typeName.vector2: return 2;
                case PgslVectorType.typeName.vector3: return 3;
                case PgslVectorType.typeName.vector4: return 4;
                default: return 2; // Should never happen.
            }
        })();

        // Build templates.
        const lTemplates: Array<TypeDeclarationAst | IExpressionAst> = this.buildTemplates(pContext, pRawTemplate);

        // Build vector definition.
        const lType: BasePgslType = (() => {
            // Template parameter needs to be the component type.
            const lComponentTypeDeclaration: TypeDeclarationAst | IExpressionAst | undefined = lTemplates[0];
            if (!(lComponentTypeDeclaration instanceof TypeDeclarationAst)) {
                return new PgslInvalidType();
            }

            return new PgslVectorType(lVectorDimension, lComponentTypeDeclaration.data.type);
        })();

        return {
            kind: PgslVectorType,
            type: lType,
            templates: lTemplates
        };
    }

    /**
     * Try to resolve raw type as void type.
     *
     * @param pRawName - Type raw name.
     * @param pRawTemplate - Type template.
     * @param pMeta - Type definition meta data.
     */
    private resolveVoid(pContext: AbstractSyntaxTreeContext, pRawName: string, pRawTemplate: TypeDeclarationAstTemplateList): TypeDeclarationAstResolvedType | null {
        // Resolve void type.
        if (pRawName !== PgslVoidType.typeName.void) {
            return null;
        }

        return {
            kind: PgslVoidType,
            type: new PgslVoidType(),
            templates: this.buildTemplates(pContext, pRawTemplate)
        };
    }
}

type TypeDeclarationAstTemplate = ExpressionCst | TypeDeclarationCst;
type TypeDeclarationAstTemplateList = Array<TypeDeclarationAstTemplate>;

type TypeDeclarationAstResolvedType = {
    kind: new (...pArgs: Array<any>) => BasePgslType;
    type: BasePgslType;
    templates: Array<TypeDeclarationAst | IExpressionAst>;
};

export type TypeDeclarationAstSource = {
    /**
     * Kind the type name is resolved as.
     */
    kind: new (...pArgs: Array<any>) => BasePgslType;

    /**
     * Type name as written.
     */
    typeName: string;

    /**
     * Template arguments as written. A pointer has its referenced type declaration as only template.
     */
    templates: Array<TypeDeclarationAst | IExpressionAst>;
};

export type TypeDeclarationAstData = {
    type: BasePgslType;
    buildIn?: PgslBuildInTypeName;

    /**
     * How the type is written in code. Not set for type declarations created from an already resolved type.
     */
    source?: TypeDeclarationAstSource;
};