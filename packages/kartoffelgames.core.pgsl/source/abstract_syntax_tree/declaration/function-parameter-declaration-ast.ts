import type { FunctionDeclarationParameterCst } from '../../concrete_syntax_tree/declaration.type.ts';
import { PgslDeclarationType } from '../../enum/pgsl-declaration-type.enum.ts';
import { PgslValueAddressSpace } from '../../enum/pgsl-value-address-space.enum.ts';
import { PgslValueFixedState } from '../../enum/pgsl-value-fixed-state.ts';
import { PgslAccessModeEnum } from '../../feature_set/enum/pgsl-access-mode-enum.ts';
import type { AbstractSyntaxTreeContext } from '../abstract-syntax-tree-context.ts';
import { AbstractSyntaxTree } from '../abstract-syntax-tree.ts';
import { TypeDeclarationAst } from '../general/type-declaration-ast.ts';
import type { IValueStoreAst, ValueStoreAstData } from '../i-value-store-ast.interface.ts';
import { PgslGenericType } from '../type/definition/pgsl-generic-type.ts';

/**
 * PGSL syntax tree for a function parameter declaration.
 */
export class FunctionParameterDeclarationAst extends AbstractSyntaxTree<FunctionDeclarationParameterCst, FunctionParameterDeclarationAstData> implements IValueStoreAst {
    private readonly mGenerics: ReadonlyArray<PgslGenericType>;

    /**
     * Parameter name.
     */
    public get name(): string {
        return this.data.name;
    }

    /**
     * Constructor.
     *
     * @param pTreeData - Parameter cst or already processed parameter data.
     * @param pGenerics - Generic types of the function overload the parameter belongs to.
     */
    public constructor(pTreeData: FunctionDeclarationParameterCst | FunctionParameterDeclarationAstData, pGenerics: ReadonlyArray<PgslGenericType>) {
        super(pTreeData);
        this.mGenerics = pGenerics;
    }

    /**
     * Process and build data of current structure.
     *
     * @param pContext - Build context.
     * @param pCst - Cst data.
     */
    protected override onProcess(pContext: AbstractSyntaxTreeContext, pCst: FunctionDeclarationParameterCst): FunctionParameterDeclarationAstData {
        // Create or read the parameter type declaration.
        const lTypeDeclaration: TypeDeclarationAst = (() => {
            // Check if parameter is generic.
            if (typeof pCst.typeDeclaration !== 'string') {
                return new TypeDeclarationAst(pCst.typeDeclaration).process(pContext);
            }

            const lGenericName: string = pCst.typeDeclaration;

            // Find the used generic type by name.
            const lGenericType: PgslGenericType | undefined = this.mGenerics.find((pGeneric) => {
                return pGeneric.name === lGenericName;
            });

            return new TypeDeclarationAst({
                type: lGenericType ?? new PgslGenericType(lGenericName, [])
            });
        })();

        return {
            typeDeclaration: lTypeDeclaration,

            // Value store data.
            fixedState: PgslValueFixedState.ScopeFixed,
            declarationType: PgslDeclarationType.Const,
            addressSpace: PgslValueAddressSpace.Function,
            type: lTypeDeclaration.data.type,
            name: pCst.name,
            constantValue: null,
            accessMode: PgslAccessModeEnum.VALUES.Read
        };
    }
}

export type FunctionParameterDeclarationAstData = {
    /**
     * Parameter type declaration.
     */
    typeDeclaration: TypeDeclarationAst;
} & ValueStoreAstData;
