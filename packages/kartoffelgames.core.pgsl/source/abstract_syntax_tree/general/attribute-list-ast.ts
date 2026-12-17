import { Dictionary, Exception } from '@kartoffelgames/core';
import type { ExpressionCst } from '../../concrete_syntax_tree/expression.type.ts';
import type { AttributeListCst } from '../../concrete_syntax_tree/general.type.ts';
import { PgslValueFixedState } from '../../enum/pgsl-value-fixed-state.ts';
import { PgslAccessModeEnum } from '../../feature_set/enum/pgsl-access-mode-enum.ts';
import { PgslInterpolateSamplingEnum } from '../../feature_set/enum/pgsl-interpolate-sampling-enum.ts';
import { PgslInterpolateTypeEnum } from '../../feature_set/enum/pgsl-interpolate-type-enum.ts';
import type { AbstractSyntaxTreeContext } from '../abstract-syntax-tree-context.ts';
import { AbstractSyntaxTree, type AbstractSyntaxTreeConstructor } from '../abstract-syntax-tree.ts';
import { FunctionOverloadDeclarationAst } from '../declaration/function-overload-declaration-ast.ts';
import { StructPropertyDeclarationAst } from '../declaration/struct-property-declaration-ast.ts';
import { VariableDeclarationAst } from '../declaration/variable-declaration-ast.ts';
import { ExpressionAstBuilder } from '../expression/expression-ast-builder.ts';
import type { IExpressionAst } from '../expression/i-expression-ast.interface.ts';
import { StringValueExpressionAst } from '../expression/single_value/string-value-expression-ast.ts';
import { PgslNumericType, type PgslNumericTypeName } from '../type/definition/pgsl-numeric-type.ts';

/**
 * Generic attribute list.
 */
export class AttributeListAst extends AbstractSyntaxTree<AttributeListCst, AttributeListAstData> {
    private static mValidAttributes: Dictionary<PgslAttributeName, AttributeDefinitionInformation> | null = null;

    /**
     * All possible attribute names.
     */
    // eslint-disable-next-line @typescript-eslint/explicit-module-boundary-types
    public static get attributeNames() {
        return {
            groupBinding: 'GroupBinding',
            accessMode: 'AccessMode',
            align: 'Align',
            blendSource: 'BlendSource',
            interpolate: 'Interpolate',
            invariant: 'Invariant',
            location: 'Location',
            size: 'Size',
            vertex: 'Vertex',
            fragment: 'Fragment',
            compute: 'Compute',
            meta: 'Meta'
        } as const;
    }

    /**
     * Get all valid attributes.
     */
    public static get validAttributes(): Dictionary<PgslAttributeName, AttributeDefinitionInformation> {
        // Initialize cached attributes when they are not set.
        if (AttributeListAst.mValidAttributes === null) {
            throw new Exception(`Attribute definitions have not been initialized yet.`, AttributeListAst);
        }
        return AttributeListAst.mValidAttributes;
    }

    /**
     * Create an empty attribute list.
     * 
     * @returns an empty attribute list.
     */
    public static empty(): AttributeListAst{
        return new AttributeListAst({
            attributeList: new Array<AttributeListAstDataAttribute>(),
            attributes: new Map<PgslAttributeName, Array<IExpressionAst>>(),
            metaValues: new Map<string, string>()
        });
    }

    /**
     * Constructor.
     *
     * @param pTreeData - Attribute list cst or already processed attribute list data.
     */
    public constructor(pTreeData: AttributeListCst | AttributeListAstData) {
        super(pTreeData);

        // Initialize cached attributes when they are not set.
        if (AttributeListAst.mValidAttributes === null) {
            AttributeListAst.mValidAttributes = this.readAttributeDefintions();
        }
    }

    /**
     * Get all parameter of attributes by name.
     * 
     * @param pName - Attribute name.
     * 
     * @returns all attribute parameters 
     */
    public getAttributeParameter(pName: PgslAttributeName): Array<IExpressionAst> {
        // Try to read attribute parameters.
        const lAttributeParameter: Array<IExpressionAst> | undefined = this.data.attributes.get(pName);
        if (!lAttributeParameter) {
            throw new Exception(`Attribute "${pName}" is not defined for the declaration.`, this);
        }

        return lAttributeParameter;
    }

    /**
     * Check if an attribute is defined.
     * 
     * @param pName - Attribute name.
     * 
     * @returns True when attribute is defined. 
     */
    public hasAttribute(pName: PgslAttributeName): boolean {
        return this.data.attributes.has(pName);
    }

    /**
     * Validate data of current structure.
     * 
     * @param pContext - Validation context.
     * @param pCst - Cst data.
     */
    protected override onProcess(pContext: AbstractSyntaxTreeContext, pCst: AttributeListCst): AttributeListAstData {
        // Create attribute list data.
        const lAttributeListData: AttributeListAstData = {
            attributeList: new Array<AttributeListAstDataAttribute>(),
            attributes: new Map<PgslAttributeName, Array<IExpressionAst>>(),
            metaValues: new Map<string, string>()
        };

        // Build each attribute.
        for (const lAttributeCst of pCst.attributes) {
            // Create every parameter AST.
            const lParameters: Array<IExpressionAst> = lAttributeCst.parameters.map((pParameterCst: ExpressionCst): IExpressionAst => {
                return ExpressionAstBuilder.build(pParameterCst).process(pContext);
            });

            // Keep every attribute as it is written.
            lAttributeListData.attributeList.push({
                name: lAttributeCst.name,
                parameters: lParameters
            });

            // Skip attributes without a definition.
            if (!AttributeListAst.validAttributes.has(lAttributeCst.name as PgslAttributeName)) {
                continue;
            }

            // Read the attribute definition.
            const lAttributeDefinition: AttributeDefinitionInformation = AttributeListAst.validAttributes.get(lAttributeCst.name as PgslAttributeName)!;

            // Skip attributes definitions that does not match parameter count.
            if (lAttributeDefinition.parameterTypes.length > 0 && !lAttributeDefinition.parameterTypes.some(pEntry => pEntry.length === lParameters.length)) {
                continue;
            }

            if (lAttributeCst.name === AttributeListAst.attributeNames.meta) {
                // Skip any metadata when parameter count is not 2 (two strings) or parameters are invalid.
                if (lParameters.length !== 2) {
                    continue;
                }
                if (!(lParameters[0] instanceof StringValueExpressionAst) || !(lParameters[1] instanceof StringValueExpressionAst)) {
                    continue;
                }

                // Interpret both parameters as two String values (meta key and meta value).
                const lMetaKeyParameter: string = lParameters[0].data.constantValue as string;
                const lMetaValueParameter: string = lParameters[1].data.constantValue as string;

                // Register meta data.
                lAttributeListData.metaValues.set(lMetaKeyParameter, lMetaValueParameter);
            } else {
                lAttributeListData.attributes.set(lAttributeCst.name as PgslAttributeName, lParameters);
            }
        }

        return lAttributeListData;
    }

    /**
     * Read all attribute definitions.
     * 
     * @returns Dictionary of all valid attributes.
     */
    private readAttributeDefintions(): Dictionary<PgslAttributeName, AttributeDefinitionInformation> {
        const lAttributes: Dictionary<PgslAttributeName, AttributeDefinitionInformation> = new Dictionary<PgslAttributeName, AttributeDefinitionInformation>();

        // Function and declaration config.
        lAttributes.set(AttributeListAst.attributeNames.groupBinding, {
            enforcedParentType: VariableDeclarationAst,
            parameterTypes: [
                [{ values: [] }, { values: [] }]
            ]
        });
        lAttributes.set(AttributeListAst.attributeNames.accessMode, {
            enforcedParentType: VariableDeclarationAst,
            parameterTypes: [
                [{ values: Object.values(PgslAccessModeEnum.VALUES) }]
            ]
        });

        // Struct type.
        lAttributes.set(AttributeListAst.attributeNames.align, {
            enforcedParentType: StructPropertyDeclarationAst,
            parameterTypes: [
                [{ type: PgslNumericType.typeName.unsignedInteger, state: PgslValueFixedState.Constant }]
            ]
        });
        lAttributes.set(AttributeListAst.attributeNames.blendSource, {
            enforcedParentType: StructPropertyDeclarationAst,
            parameterTypes: [
                [{ type: PgslNumericType.typeName.unsignedInteger, state: PgslValueFixedState.Constant }] // Location output.
            ]
        });
        lAttributes.set(AttributeListAst.attributeNames.interpolate, {
            enforcedParentType: StructPropertyDeclarationAst,
            parameterTypes: [
                [{ values: Object.values(PgslInterpolateTypeEnum.VALUES) }],
                [{ values: Object.values(PgslInterpolateTypeEnum.VALUES) }, { values: Object.values(PgslInterpolateSamplingEnum.VALUES) }]
            ]
        });
        lAttributes.set(AttributeListAst.attributeNames.invariant, {
            enforcedParentType: StructPropertyDeclarationAst,
            parameterTypes: []
        });
        lAttributes.set(AttributeListAst.attributeNames.location, {
            enforcedParentType: StructPropertyDeclarationAst,
            parameterTypes: [
                [{ values: [] }]
            ]
        });
        lAttributes.set(AttributeListAst.attributeNames.size, {
            enforcedParentType: StructPropertyDeclarationAst,
            parameterTypes: [
                [{ type: PgslNumericType.typeName.unsignedInteger, state: PgslValueFixedState.Constant }]
            ]
        });

        // Entry points.
        lAttributes.set(AttributeListAst.attributeNames.vertex, {
            enforcedParentType: FunctionOverloadDeclarationAst,
            parameterTypes: []
        });
        lAttributes.set(AttributeListAst.attributeNames.fragment, {
            enforcedParentType: FunctionOverloadDeclarationAst,
            parameterTypes: []
        });
        lAttributes.set(AttributeListAst.attributeNames.compute, {
            enforcedParentType: FunctionOverloadDeclarationAst,
            parameterTypes: [ // Parameters for workgroup size.
                [
                    { type: PgslNumericType.typeName.signedInteger, state: PgslValueFixedState.Constant },
                    { type: PgslNumericType.typeName.signedInteger, state: PgslValueFixedState.Constant },
                    { type: PgslNumericType.typeName.signedInteger, state: PgslValueFixedState.Constant }
                ]
            ]
        });

        // Meta attribute for custom annotations and compiler directives.
        lAttributes.set(AttributeListAst.attributeNames.meta, {
            parameterTypes: [
                [{ values: [] }, { values: [] }]
            ]
        });

        return lAttributes;
    };
}

export type PgslAttributeName = typeof AttributeListAst.attributeNames[keyof typeof AttributeListAst.attributeNames];

export type PgslAttributeListSyntaxTreeConstructorParameterAttribute = {
    name: string,
    parameter?: Array<IExpressionAst>;
};

export type AttributeDefinitionNumberParameter = {
    type: PgslNumericTypeName;
    state: PgslValueFixedState;
};

export type AttributeDefinitionStringParameter = {
    values: Array<string>;
};

export type AttributeDefinitionInformation = {
    /**
     * Enforced parent type. If not set, any parent type is valid.
     */
    enforcedParentType?: AbstractSyntaxTreeConstructor;

    /**
     * Name: Valid parameter types.
     * Each entry in the outer array represents a valid parameter count.
     */
    parameterTypes: Array<
        Array<AttributeDefinitionNumberParameter | AttributeDefinitionStringParameter>
    >;
};

export type AttributeListAstData = {
    /**
     * Every attribute as it is written, including unknown and repeated attributes.
     */
    attributeList: Array<AttributeListAstDataAttribute>;

    /**
     * Known attributes with a valid parameter count.
     */
    attributes: Map<PgslAttributeName, Array<IExpressionAst>>;
    metaValues: Map<string, string>;
};

export type AttributeListAstDataAttribute = {
    name: string;
    parameters: Array<IExpressionAst>;
};
