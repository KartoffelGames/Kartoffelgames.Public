import type { FunctionOverloadDeclarationCst } from '../../concrete_syntax_tree/declaration.type.ts';
import { PgslValueFixedState } from '../../enum/pgsl-value-fixed-state.ts';
import type { AbstractSyntaxTreeContext } from '../abstract-syntax-tree-context.ts';
import { AbstractSyntaxTree } from "../abstract-syntax-tree.ts";
import type { IExpressionAst } from '../expression/i-expression-ast.interface.ts';
import { AttributeListAst } from '../general/attribute-list-ast.ts';
import { TypeDeclarationAst } from '../general/type-declaration-ast.ts';
import { BlockStatementAst } from '../statement/execution/block-statement-ast.ts';
import { PgslGenericType } from '../type/definition/pgsl-generic-type.ts';
import { PgslStructType } from '../type/definition/pgsl-struct-type.ts';
import type { DeclarationAstData } from './base-declaration-ast.ts';
import { FunctionParameterDeclarationAst } from './function-parameter-declaration-ast.ts';

export class FunctionOverloadDeclarationAst extends AbstractSyntaxTree<FunctionOverloadDeclarationCst, FunctionOverloadDeclarationAstData> {
    private readonly mFunctionName: string;

    /**
     * Functions name.
     */
    public get name(): string {
        return this.mFunctionName;
    }

    /**
     * Constructor.
     *
     * @param pFunctionName - Function name.
     * @param pTreeData - Function overload cst or already processed overload data.
     */
    public constructor(pFunctionName: string, pTreeData: FunctionOverloadDeclarationCst | FunctionOverloadDeclarationAstData) {
        super(pTreeData);
        this.mFunctionName = pFunctionName;
    }

    /**
     * Process and build data of current structure.
     * 
     * @param pContext - Build context.
     * @param pCst - Cst data.
     */
    protected override onProcess(pContext: AbstractSyntaxTreeContext, pCst: FunctionOverloadDeclarationCst): FunctionOverloadDeclarationAstData {
        // Create attribute list for this declaration.
        const lAttributes: AttributeListAst = new AttributeListAst(pCst.attributeList, this).process(pContext);

        // Create every generic type of this declaration and keep the restriction type declarations of each generic.
        const lGenericRestrictions: Map<PgslGenericType, Array<TypeDeclarationAst>> = new Map<PgslGenericType, Array<TypeDeclarationAst>>(pCst.generics.map((pGenericCst): [PgslGenericType, Array<TypeDeclarationAst>] => {
            // Create generic restrictions as type declarations.
            const lRestrictionTypeDeclarations: Array<TypeDeclarationAst> = pGenericCst.restrictions.map((pRestrictionTypeDeclarationCst) => {
                return new TypeDeclarationAst(pRestrictionTypeDeclarationCst).process(pContext);
            });

            // Create the generic with the raw restriction types.
            const lGenericType: PgslGenericType = new PgslGenericType(pGenericCst.name, lRestrictionTypeDeclarations.map((pRestrictionTypeDeclaration) => {
                return pRestrictionTypeDeclaration.data.type;
            }));

            return [lGenericType, lRestrictionTypeDeclarations];
        }));

        // Every generic type of this declaration.
        const lGenericTypes: Array<PgslGenericType> = [...lGenericRestrictions.keys()];

        return pContext.pushScope('function', () => {
            // Create parameter list.
            const lParameterList: Array<FunctionParameterDeclarationAst> = new Array<FunctionParameterDeclarationAst>();
            for (const lParameterCst of pCst.parameters) {
                const lParameter: FunctionParameterDeclarationAst = new FunctionParameterDeclarationAst(lParameterCst, lGenericTypes).process(pContext);

                // Register parameter in current scope.
                pContext.registerScopeItem(lParameter);

                // And add to parameter list.
                lParameterList.push(lParameter);
            }

            // Create block for each header.
            const lBlock: BlockStatementAst = new BlockStatementAst(pCst.block).process(pContext);

            // Build return type.
            const lReturnTypeDeclaration: TypeDeclarationAst = new TypeDeclarationAst(pCst.returnType).process(pContext);

            const lDeclarationResult: FunctionOverloadDeclarationAstData = {
                attributes: lAttributes,
                name: this.mFunctionName,
                parameter: lParameterList,
                returnType: lReturnTypeDeclaration,
                block: lBlock,
                generic: {
                    types: lGenericTypes,
                    restrictions: lGenericRestrictions
                }
            };

            // Find entry point.
            const lEntryPoint: FunctionOverloadDeclarationAstDataEntryPoint | null = this.readEntryPoint(lAttributes, lDeclarationResult);
            if (lEntryPoint) {
                lDeclarationResult.entryPoint = lEntryPoint;
            }

            // Add declaration data.
            return lDeclarationResult;
        }, this);
    }

    /**
     * Read entry point information from function attributes.
     *
     * @param pAttributes - Function attributes.
     * @param pDeclaration - Function overload data.
     *
     * @returns Entry point data or null if function is not an entry point.
     */
    private readEntryPoint(pAttributes: AttributeListAst, pDeclaration: FunctionOverloadDeclarationAstData): FunctionOverloadDeclarationAstDataEntryPoint | null {
        // Read the struct type of a type declaration or not if its not a enum at all.
        const lStructTypeOf = (pTypeDeclaration: TypeDeclarationAst | undefined): PgslStructType | null => {
            if (pTypeDeclaration?.data.type instanceof PgslStructType) {
                return pTypeDeclaration.data.type;
            }

            return null;
        };

        // Read struct type of parameters and return values.
        const lParameterStructType: PgslStructType | null = lStructTypeOf(pDeclaration.parameter[0]?.data.typeDeclaration);
        const lReturnStructType: PgslStructType | null = lStructTypeOf(pDeclaration.returnType);

        switch (true) {
            case pAttributes.hasAttribute(AttributeListAst.attributeNames.vertex): {
                return {
                    stage: 'vertex',
                    parameter: lParameterStructType,
                    returnType: lReturnStructType
                };
            }
            case pAttributes.hasAttribute(AttributeListAst.attributeNames.fragment): {
                return {
                    stage: 'fragment',
                    parameter: lParameterStructType,
                    returnType: lReturnStructType
                };
            }
            case pAttributes.hasAttribute(AttributeListAst.attributeNames.compute): {
                // Read the workgroup size from the compute attribute parameters.
                const lWorkgroupSize: FunctionOverloadDeclarationAstDataEntryPointWorkgroupSize | null = (() => {
                    // Workgroup size needs to be three parameters.
                    const lAttributeParameter: Array<IExpressionAst> = pAttributes.getAttributeParameter(AttributeListAst.attributeNames.compute);
                    if (lAttributeParameter.length !== 3) {
                        return null;
                    }

                    // Every parameter needs a constant integer value.
                    for (const lParameter of lAttributeParameter) {
                        if (lParameter.data.fixedState !== PgslValueFixedState.Constant || !Number.isInteger(lParameter.data.constantValue)) {
                            return null;
                        }
                    }

                    return {
                        x: lAttributeParameter[0].data.constantValue as number,
                        y: lAttributeParameter[1].data.constantValue as number,
                        z: lAttributeParameter[2].data.constantValue as number
                    };
                })();

                return {
                    stage: 'compute',
                    parameter: lParameterStructType,
                    returnType: lReturnStructType,
                    workgroupSize: lWorkgroupSize
                };
            }
        }

        return null;
    }
}

/**
 * Function declaration header containing parameters and result type.
 */
export type FunctionOverloadDeclarationAstData = {
    /**
     * Function name.
     */
    name: string;

    /**
     * Function generic types.
     */
    generic: {
        /**
         * Just the generic types.
         */
        types: Array<PgslGenericType>;

        /**
         * Restriction type declarations of every generic.
         */
        restrictions: Map<PgslGenericType, Array<TypeDeclarationAst>>;
    };

    /**
     * Function parameter list.
     */
    parameter: Array<FunctionParameterDeclarationAst>;

    /**
     * Function result type.
     */
    returnType: TypeDeclarationAst;

    /**
     * Function block.
     */
    block: BlockStatementAst;

    /**
     * Function entry point information.
     */
    entryPoint?: FunctionOverloadDeclarationAstDataEntryPoint;
} & DeclarationAstData;

/**
 * Workgroup size specification for compute shaders.
 */
export type FunctionOverloadDeclarationAstDataEntryPointWorkgroupSize = {
    /**
     * X dimension of the workgroup
     */
    x: number;

    /**
     * Y dimension of the workgroup
     */
    y: number;

    /**
     * Z dimension of the workgroup
     */
    z: number;
};

/**
 * Supported shader entry point stages.
 */
export type FunctionDeclarationAstEntryPointStage = 'vertex' | 'fragment' | 'compute';

/**
 * Entry point information for shader functions.
 * Specifies the shader stage and related configuration.
 */
export type FunctionOverloadDeclarationAstDataEntryPoint = {
    stage: 'compute';

    /**
     * Optional input parameters as struct.
     */
    parameter: PgslStructType | null;

    /**
     * Output values as struct.
     */
    returnType: PgslStructType | null;

    /**
     * Workgroup size.
     */
    workgroupSize: FunctionOverloadDeclarationAstDataEntryPointWorkgroupSize | null;
} | {
    stage: 'vertex' | 'fragment';

    /**
     * Input parameters as struct.
     */
    parameter: PgslStructType | null;

    /**
     * Output values as struct.
     */
    returnType: PgslStructType | null;
};