import { EnumUtil, Exception } from '@kartoffelgames/core';
import type { VariableDeclarationStatementCst } from '../../../concrete_syntax_tree/statement.type.ts';
import { PgslDeclarationType } from '../../../enum/pgsl-declaration-type.enum.ts';
import { PgslValueAddressSpace } from '../../../enum/pgsl-value-address-space.enum.ts';
import { PgslValueFixedState } from '../../../enum/pgsl-value-fixed-state.ts';
import { PgslAccessModeEnum } from '../../../feature_set/enum/pgsl-access-mode-enum.ts';
import type { AbstractSyntaxTreeContext } from '../../abstract-syntax-tree-context.ts';
import { ExpressionAstBuilder } from '../../expression/expression-ast-builder.ts';
import type { IExpressionAst } from '../../expression/i-expression-ast.interface.ts';
import { TypeDeclarationAst } from '../../general/type-declaration-ast.ts';
import type { IValueStoreAst, ValueStoreAstData } from '../../i-value-store-ast.interface.ts';
import type { BasePgslType } from '../../type/definition/base-pgsl-type.ts';
import { PgslPointerType } from '../../type/definition/pgsl-pointer-type.ts';
import { BaseStatementAst, StatementAstControlFlow, type StatementAstData } from '../base-statement-ast.ts';

/**
 * PGSL structure holding a variable declaration for a function scope variable.
 */
export class VariableDeclarationStatementAst extends BaseStatementAst<VariableDeclarationStatementCst, VariableDeclarationStatementAstData> implements IValueStoreAst {
    /**
     * Variable name.
     */
    public get name(): string {
        return this.data.name;
    }

    /**
     * Process the variable declaration and register it in the current scope afterwards.
     *
     * @param pContext - Processing context.
     *
     * @returns This syntax tree node.
     */
    public override process(pContext: AbstractSyntaxTreeContext): this {
        super.process(pContext);

        // Register variable after its data is processed, so its own initialization can not use it.
        pContext.registerScopeItem(this);

        return this;
    }

    /**
     * Validate data of current structure.
     * 
     * @param pContext - Validation context.
     * @param pCst - Cst data.
     */
    protected onProcess(pContext: AbstractSyntaxTreeContext, pCst: VariableDeclarationStatementCst): VariableDeclarationStatementAstData {
        // Parse declaration type.
        const lDeclarationType: PgslDeclarationType | undefined = EnumUtil.cast(PgslDeclarationType, pCst.declarationType);
        if (!lDeclarationType) {
            throw new Exception(`Declaration type "${pCst.declarationType}" is not known.`, this);
        }

        // Create type declaration.
        const lTypeDeclaration: TypeDeclarationAst = new TypeDeclarationAst(pCst.typeDeclaration).process(pContext);
        const lType: BasePgslType = lTypeDeclaration.data.type;

        // Expression value has a fixed byte size.

        let lConstantValue: number | string | null = null;
        let lExpression: IExpressionAst | null = null;

        // Read expression attachment when a expression is present.
        if (pCst.expression) {
            lExpression = ExpressionAstBuilder.build(pCst.expression).process(pContext);

            // Only a const declaration can set a constant value.
            if (lDeclarationType === PgslDeclarationType.Const) {
                lConstantValue = lExpression.data.constantValue;
            }
        }

        // Determinate fixed state based on declaration type and expression.
        const lFixedState: PgslValueFixedState = (() => {
            // Let declarations are always variable.
            if (lDeclarationType === PgslDeclarationType.Let) {
                return PgslValueFixedState.Variable;
            }

            if (lDeclarationType === PgslDeclarationType.Const) {
                // When defined as constant and the expression is also a constant, the fixed state is constant.
                if (lExpression && lExpression.data.fixedState === PgslValueFixedState.Constant) {
                    return PgslValueFixedState.Constant;
                }

                // Otherwise a function scoped fixed value that is not constant on creation time.
                return PgslValueFixedState.ScopeFixed;
            }

            return PgslValueFixedState.Variable;
        })();

        // If a expression is present, read the address space and attach it to the pointer type.
        if (lType instanceof PgslPointerType && lExpression) {
            lType.assignAddressSpace(lExpression.data.storageAddressSpace, pContext);
        }

        return {
            // Statement data.
            typeDeclaration: lTypeDeclaration,
            expression: lExpression,

            // Value store data.
            fixedState: lFixedState,
            declarationType: lDeclarationType,
            addressSpace: PgslValueAddressSpace.Function,
            type: lType,
            name: pCst.name,
            constantValue: typeof lConstantValue === 'number' ? lConstantValue : null,
            accessMode: PgslAccessModeEnum.VALUES.ReadWrite,

            // Static behaviour.
            controlFlow: [StatementAstControlFlow.Next]
        };
    }
}

export type VariableDeclarationStatementAstData = {
    typeDeclaration: TypeDeclarationAst;
    expression: IExpressionAst | null;
} & StatementAstData & ValueStoreAstData;