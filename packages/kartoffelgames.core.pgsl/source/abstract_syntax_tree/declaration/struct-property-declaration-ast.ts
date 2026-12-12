import type { StructPropertyDeclarationCst } from '../../concrete_syntax_tree/declaration.type.ts';
import { type PgslInterpolateSampling, PgslInterpolateSamplingEnum } from '../../feature_set/enum/pgsl-interpolate-sampling-enum.ts';
import { type PgslInterpolateType, PgslInterpolateTypeEnum } from '../../feature_set/enum/pgsl-interpolate-type-enum.ts';
import type { AbstractSyntaxTreeContext } from '../abstract-syntax-tree-context.ts';
import { AbstractSyntaxTree } from "../abstract-syntax-tree.ts";
import type { IExpressionAst } from '../expression/i-expression-ast.interface.ts';
import { AttributeListAst } from '../general/attribute-list-ast.ts';
import { TypeDeclarationAst } from '../general/type-declaration-ast.ts';
import { type DeclarationAstData } from './base-declaration-ast.ts';
import type { StructDeclarationAst } from './struct-declaration-ast.ts';

/**
 * PGSL syntax tree for a struct property declaration.
 */
export class StructPropertyDeclarationAst extends AbstractSyntaxTree<StructPropertyDeclarationCst, StructPropertyDeclarationAstData> {
    private readonly mStruct: StructDeclarationAst;

    /**
     * Struct property name.
     */
    public get name(): string {
        return this.data.name;
    }

    /**
     * Gets the struct this property belongs to.
     */
    public get struct(): StructDeclarationAst {
        return this.mStruct;
    }

    /**
     * Creates an instance of StructPropertyDeclarationAst.
     *
     * @param pTreeData - Concrete syntax tree node or already processed property data.
     * @param pStruct - The struct this property belongs to.
     */
    public constructor(pTreeData: StructPropertyDeclarationCst | StructPropertyDeclarationAstData, pStruct: StructDeclarationAst) {
        super(pTreeData);
        this.mStruct = pStruct;
    }

    /**
     * Validate data of current structure.
     *
     * @param pContext - Validation context.
     * @param pCst - Cst data.
     */
    protected override onProcess(pContext: AbstractSyntaxTreeContext, pCst: StructPropertyDeclarationCst): StructPropertyDeclarationAstData {
        // Create attribute list.
        const lAttributes: AttributeListAst = new AttributeListAst(pCst.attributeList, this).process(pContext);

        // Get property type.
        const lTypeDeclaration: TypeDeclarationAst = new TypeDeclarationAst(pCst.typeDeclaration).process(pContext);

        return {
            attributes: lAttributes,
            name: pCst.name,
            typeDeclaration: lTypeDeclaration,
            meta: this.getMeta(lAttributes)
        };
    }

    /**
     * Gets the alignment from the align attribute.
     *
     * @param pAttributes - Attribute list.
     *
     * @returns The alignment or null if attribute not present or invalid.
     */
    private getAlignment(pAttributes: AttributeListAst): number | null {
        if (!pAttributes.hasAttribute(AttributeListAst.attributeNames.align)) {
            return null;
        }

        // Read attribute parameters.
        const lAttributeParameter: Array<IExpressionAst> = pAttributes.getAttributeParameter(AttributeListAst.attributeNames.align)!;
        if (lAttributeParameter.length !== 1) {
            return null;
        }

        // Read expression trace.
        const lAlignExpression: IExpressionAst = lAttributeParameter[0];

        // Expression must have a constant value.
        if (typeof lAlignExpression.data.constantValue !== 'number') {
            return null;
        }

        return lAlignExpression.data.constantValue;
    }

    /**
     * Gets the blend source from the blend source attribute.
     *
     * @param pAttributes - Attribute list.
     *
     * @returns The blend source or null if attribute not present or invalid.
     */
    private getBlendSource(pAttributes: AttributeListAst): number | null {
        if (!pAttributes.hasAttribute(AttributeListAst.attributeNames.blendSource)) {
            return null;
        }

        // Read attribute parameters.
        const lAttributeParameter: Array<IExpressionAst> = pAttributes.getAttributeParameter(AttributeListAst.attributeNames.blendSource)!;
        if (lAttributeParameter.length !== 1) {
            return null;
        }

        // Read expression trace.
        const lBlendSourceExpression: IExpressionAst = lAttributeParameter[0];

        // Expression must have a constant value.
        if (typeof lBlendSourceExpression.data.constantValue !== 'number') {
            return null;
        }

        return lBlendSourceExpression.data.constantValue;
    }

    /**
     * Gets the interpolation from the interpolate attribute.
     *
     * @param pAttributes - Attribute list.
     *
     * @returns The interpolation configuration or null if attribute not present or invalid.
     */
    private getInterpolation(pAttributes: AttributeListAst): { type: PgslInterpolateType, sampling: PgslInterpolateSampling; } | null {
        if (!pAttributes.hasAttribute(AttributeListAst.attributeNames.interpolate)) {
            return null;
        }

        // Read attribute parameters.
        const lAttributeParameter: Array<IExpressionAst> = pAttributes.getAttributeParameter(AttributeListAst.attributeNames.interpolate)!;
        if (lAttributeParameter.length !== 2) {
            return null;
        }

        // Read expression trace.
        const lInterpolationTypeExpression: IExpressionAst = lAttributeParameter[0];
        const lSamplingExpression: IExpressionAst = lAttributeParameter[1];

        // Both expressions must have a constant value.
        if (typeof lInterpolationTypeExpression.data.constantValue !== 'string' || typeof lSamplingExpression.data.constantValue !== 'string') {
            return null;
        }

        // Both constant values must be valid enum values.
        if (!PgslInterpolateTypeEnum.containsValue(lInterpolationTypeExpression.data.constantValue) || !PgslInterpolateSamplingEnum.containsValue(lSamplingExpression.data.constantValue)) {
            return null;
        }

        return {
            type: lInterpolationTypeExpression.data.constantValue,
            sampling: lSamplingExpression.data.constantValue,
        };
    }

    /**
     * Gets the location name from the location attribute.
     *
     * @param pAttributes - Attribute list.
     *
     * @returns The location name or null if attribute not present or invalid.
     */
    private getLocationName(pAttributes: AttributeListAst): string | null {
        if (!pAttributes.hasAttribute(AttributeListAst.attributeNames.location)) {
            return null;
        }

        // Read attribute parameter.
        const lAttributeParameter: Array<IExpressionAst> = pAttributes.getAttributeParameter(AttributeListAst.attributeNames.location)!;
        if (lAttributeParameter.length !== 1) {
            return null;
        }

        // Read expression trace.
        const lLocationExpression: IExpressionAst = lAttributeParameter[0];

        // Expression must have a constant value.
        if (typeof lLocationExpression.data.constantValue !== 'string') {
            return null;
        }

        return lLocationExpression.data.constantValue;
    }

    /**
     * Get metadata for the struct property.
     *
     * @param pAttributes - Attribute list.
     *
     * @returns Metadata for the struct property.
     */
    private getMeta(pAttributes: AttributeListAst): StructPropertyDeclarationAstData['meta'] {
        // Set property meta based on attributes.
        const lMeta: StructPropertyDeclarationAstData['meta'] = {};

        // Check for location attribute.
        const lLocationName = this.getLocationName(pAttributes);
        if (lLocationName !== null) {
            lMeta.locationName = lLocationName;
        }

        // Check for size attribute.
        const lSize = this.getSize(pAttributes);
        if (lSize !== null) {
            lMeta.size = lSize;
        }

        // Check for alignment attribute.
        const lAlignment = this.getAlignment(pAttributes);
        if (lAlignment !== null) {
            lMeta.alignment = lAlignment;
        }

        // Check for blend source attribute.
        const lBlendSrc = this.getBlendSource(pAttributes);
        if (lBlendSrc !== null) {
            lMeta.blendSrc = lBlendSrc;
        }

        // Check for interpolation attribute.
        const lInterpolation = this.getInterpolation(pAttributes);
        if (lInterpolation !== null) {
            lMeta.interpolation = lInterpolation;
        }

        return lMeta;
    }

    /**
     * Gets the size from the size attribute.
     *
     * @param pAttributes - Attribute list.
     *
     * @returns The size or null if attribute not present or invalid.
     */
    private getSize(pAttributes: AttributeListAst): number | null {
        if (!pAttributes.hasAttribute(AttributeListAst.attributeNames.size)) {
            return null;
        }

        // Read attribute parameters.
        const lAttributeParameter: Array<IExpressionAst> = pAttributes.getAttributeParameter(AttributeListAst.attributeNames.size)!;
        if (lAttributeParameter.length !== 1) {
            return null;
        }

        // Read expression trace.
        const lSizeExpression: IExpressionAst = lAttributeParameter[0];

        // Expression must have a constant value.
        if (typeof lSizeExpression.data.constantValue !== 'number') {
            return null;
        }

        return lSizeExpression.data.constantValue;
    }
}

export type StructPropertyDeclarationAstData = {
    /**
     * The name of the property
     */
    name: string;

    /**
     * The type of the property
     */
    typeDeclaration: TypeDeclarationAst;

    /**
     * Metadata for the property
     */
    meta: {
        /**
         * Memory alignment requirement in bytes
         */
        alignment?: number;

        /**
         * Size of the property in bytes
         */
        size?: number;

        /**
         * Location name for vertex to fragment or texture location data
         */
        locationName?: string;

        /**
         * Interpolation mode for vertex to fragment data
         */
        interpolation?: {
            type: PgslInterpolateType,
            sampling: PgslInterpolateSampling,
        };

        /**
         * Blend source configuration
         */
        blendSrc?: number;
    };
} & DeclarationAstData;