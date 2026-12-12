import { EnumUtil, Exception } from '@kartoffelgames/core';
import type { VariableDeclarationCst } from '../../concrete_syntax_tree/declaration.type.ts';
import { PgslDeclarationType } from '../../enum/pgsl-declaration-type.enum.ts';
import { PgslValueAddressSpace } from '../../enum/pgsl-value-address-space.enum.ts';
import { PgslValueFixedState } from '../../enum/pgsl-value-fixed-state.ts';
import { PgslAccessModeEnum, type PgslAccessMode } from '../../feature_set/enum/pgsl-access-mode-enum.ts';
import type { AbstractSyntaxTreeContext } from '../abstract-syntax-tree-context.ts';
import { ExpressionAstBuilder } from '../expression/expression-ast-builder.ts';
import type { IExpressionAst } from '../expression/i-expression-ast.interface.ts';
import { AttributeListAst } from '../general/attribute-list-ast.ts';
import { TypeDeclarationAst } from '../general/type-declaration-ast.ts';
import type { IValueStoreAst, ValueStoreAstData } from '../i-value-store-ast.interface.ts';
import { BasePgslTypeKind, type BasePgslType } from '../type/definition/base-pgsl-type.ts';
import { PgslPointerType } from '../type/definition/pgsl-pointer-type.ts';
import { BaseDeclarationAst, type DeclarationAstData } from './base-declaration-ast.ts';

/**
 * PGSL syntax tree for a alias declaration.
 */
export class VariableDeclarationAst extends BaseDeclarationAst<VariableDeclarationCst, VariableDeclarationAstData> implements IValueStoreAst {
    /**
     * All possible declaration types.
     */
    // eslint-disable-next-line @typescript-eslint/explicit-module-boundary-types
    public static get declarationType() {
        return {
            const: PgslDeclarationType.Const,
            storage: PgslDeclarationType.Storage,
            uniform: PgslDeclarationType.Uniform,
            workgroup: PgslDeclarationType.Workgroup,
            private: PgslDeclarationType.Private,
            param: PgslDeclarationType.Param
        } as const;
    }

    /**
     * Variable name.
     */
    public get name(): string {
        return this.data.name;
    }

    /**
     * Validate data of current structure.
     * https://www.w3.org/TR/WGSL/#var-and-value
     * 
     * @param pContext - Validation context.
     * @param pCst - Cst data.
     */
    protected override onProcess(pContext: AbstractSyntaxTreeContext, pCst: VariableDeclarationCst): VariableDeclarationAstData {
        // Create attribute list.
        const lAttributes: AttributeListAst = new AttributeListAst(pCst.attributeList, this).process(pContext);

        // Read type of type declaration.
        const lTypeDeclaration: TypeDeclarationAst = new TypeDeclarationAst(pCst.typeDeclaration).process(pContext);
        const lType: BasePgslType = lTypeDeclaration.data.type;

        // Read optional expression attachment.
        let lExpression: IExpressionAst | null = null;
        if (pCst.expression) {
            lExpression = ExpressionAstBuilder.build(pCst.expression).process(pContext);
        }

        // Try to parse declaration type.
        const lDeclarationType: PgslDeclarationType | undefined = EnumUtil.cast(PgslDeclarationType, pCst.declarationType);
        if (!lDeclarationType) {
            // That should never happen but lets keep it here.
            throw new Exception(`Declaration type "${pCst.declarationType}" is not known.`, this);
        }

        // For pointer types, assign address space from expression.
        if (lExpression && lType instanceof PgslPointerType) {
            lType.assignAddressSpace(lExpression.data.storageAddressSpace, pContext);
        }

        // Read meta data.
        const lFixedState: PgslValueFixedState = this.getValueFixedState(lDeclarationType);
        const lAccessMode: PgslAccessMode = this.getAccessMode(lAttributes);
        const lAddressSpace: PgslValueAddressSpace = this.getAddressSpace(lDeclarationType, lType);
        const lBindingInformation: { bindGroupName: string; bindLocationName: string; } | null = this.getBindingInformation(lAttributes);

        // Return built data.
        return {
            accessMode: lAccessMode,
            addressSpace: lAddressSpace,
            attributes: lAttributes,
            bindingInformation: lBindingInformation,
            constantValue: this.getConstantValue(lDeclarationType, lExpression),
            declarationType: lDeclarationType,
            expression: lExpression,
            fixedState: lFixedState,
            name: pCst.name,
            type: lType,
            typeDeclaration: lTypeDeclaration
        };
    }

    /**
     * Gets the access mode from attributes.
     *
     * @param pAttributes - Attribute list.
     *
     * @returns The access mode.
     */
    private getAccessMode(pAttributes: AttributeListAst): PgslAccessMode {
        // Default access mode is read.
        if (!pAttributes.hasAttribute(AttributeListAst.attributeNames.accessMode)) {
            return PgslAccessModeEnum.VALUES.Read;
        }

        // Read attribute parameters access mode attribute must have one parameter.
        const lAttributeParameter: Array<IExpressionAst> = pAttributes.getAttributeParameter(AttributeListAst.attributeNames.accessMode)!;
        if (lAttributeParameter.length !== 1) {
            return PgslAccessModeEnum.VALUES.Read;
        }

        // Read first expression.
        const lAccessModeExpression: IExpressionAst = lAttributeParameter[0];

        // Expression must have a constant value.
        if (typeof lAccessModeExpression.data.constantValue !== 'string') {
            return PgslAccessModeEnum.VALUES.Read;
        }

        // If value is not part of enum, return default.
        if (!PgslAccessModeEnum.containsValue(lAccessModeExpression.data.constantValue)) {
            return PgslAccessModeEnum.VALUES.Read;
        }

        // Transpile attribute parameters. We assume the transpiled value is valid here as it was validated before.
        return lAccessModeExpression.data.constantValue as PgslAccessMode;
    }

    /**
     * Gets the address space based on declaration type and value type.
     *
     * @param pDeclarationType - Declaration type.
     * @param pType - Value type.
     *
     * @returns The address space.
     */
    private getAddressSpace(pDeclarationType: PgslDeclarationType, pType: BasePgslType): PgslValueAddressSpace {
        // For texture and sampler types, we always use texture address space.
        if (pType.isKind(BasePgslTypeKind.Sampler) || pType.isKind(BasePgslTypeKind.Texture)) {
            return PgslValueAddressSpace.Texture;
        }

        switch (pDeclarationType) {
            case PgslDeclarationType.Storage:
                return PgslValueAddressSpace.Storage;
            case PgslDeclarationType.Uniform:
                return PgslValueAddressSpace.Uniform;
            case PgslDeclarationType.Workgroup:
                return PgslValueAddressSpace.Workgroup;
            case PgslDeclarationType.Const:
            case PgslDeclarationType.Private:
            case PgslDeclarationType.Param:
                return PgslValueAddressSpace.Module;
        }

        // Unknown declarations are modules.
        return PgslValueAddressSpace.Module;
    }

    /**
     * Gets the binding information from attributes.
     *
     * @param pAttributes - Attribute list.
     *
     * @returns The binding information or null if not present.
     */
    private getBindingInformation(pAttributes: AttributeListAst): { bindGroupName: string; bindLocationName: string; } | null {
        // Default binding information is null.
        if (!pAttributes.hasAttribute(AttributeListAst.attributeNames.groupBinding)) {
            return null;
        }

        // Read attribute parameters group binding attribute must have one parameter.
        const lAttributeParameter: Array<IExpressionAst> = pAttributes.getAttributeParameter(AttributeListAst.attributeNames.groupBinding)!;
        if (lAttributeParameter.length !== 2) {
            return null;
        }

        // Read trace of group name parameter.
        const lGroupNameExpression: IExpressionAst = lAttributeParameter[0];
        if (!lGroupNameExpression) {
            throw new Exception('Expression trace for group name is missing. This should never happen.', this);
        }

        // Read trace of location name parameter.
        const lLocationNameExpression: IExpressionAst = lAttributeParameter[1];
        if (!lLocationNameExpression) {
            throw new Exception('Expression trace for location name is missing. This should never happen.', this);
        }

        // Both parameters must be a constant string.
        if (typeof lGroupNameExpression.data.constantValue !== 'string' || typeof lLocationNameExpression.data.constantValue !== 'string') {
            return null;
        }

        return {
            bindGroupName: lGroupNameExpression.data.constantValue,
            bindLocationName: lLocationNameExpression.data.constantValue
        };
    }

    /**
     * Gets the constant value from an expression.
     *
     * @param pDeclarationType - Declaration type.
     * @param pExpression - Expression to extract constant value from.
     *
     * @returns The constant value or null if not available.
     */
    private getConstantValue(pDeclarationType: PgslDeclarationType, pExpression: IExpressionAst | null): number | null {
        // Only a const declaration can set a constant value.
        if (pDeclarationType !== PgslDeclarationType.Const) {
            return null;
        }

        // Constant value must be a number.
        if (!pExpression || typeof pExpression.data.constantValue !== 'number') {
            return null;
        }

        return pExpression.data.constantValue;
    }

    /**
     * Gets the fixed state based on declaration type.
     *
     * @param pDeclarationType - Declaration type.
     *
     * @returns The fixed state.
     */
    private getValueFixedState(pDeclarationType: PgslDeclarationType): PgslValueFixedState {
        switch (pDeclarationType) {
            case PgslDeclarationType.Const:
                return PgslValueFixedState.Constant;
            case PgslDeclarationType.Param:
                return PgslValueFixedState.PipelineCreationFixed;
        }

        return PgslValueFixedState.Variable;
    }
}

export type VariableDeclarationAstType = (typeof VariableDeclarationAst.declarationType)[keyof typeof VariableDeclarationAst.declarationType];

export type VariableDeclarationAstData = {
    /**
     * Value initialization expression.
     */
    expression: IExpressionAst | null;

    /**
     * Type declaration.
     */
    typeDeclaration: TypeDeclarationAst;

    /**
     * Binding information.
     */
    bindingInformation: { bindGroupName: string; bindLocationName: string; } | null;
} & DeclarationAstData & ValueStoreAstData;