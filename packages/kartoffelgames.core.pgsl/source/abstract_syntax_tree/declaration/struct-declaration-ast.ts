import type { StructDeclarationCst } from '../../concrete_syntax_tree/declaration.type.ts';
import type { AbstractSyntaxTreeContext } from '../abstract-syntax-tree-context.ts';
import { AttributeListAst } from '../general/attribute-list-ast.ts';
import { BaseDeclarationAst, type DeclarationAstData } from './base-declaration-ast.ts';
import { StructPropertyDeclarationAst } from './struct-property-declaration-ast.ts';

/**
 * PGSL syntax tree for a struct declaration.
 */
export class StructDeclarationAst extends BaseDeclarationAst<StructDeclarationCst, StructDeclarationAstData> {
    /**
     * Struct name.
     */
    public get name(): string {
        return this.data.name;
    }

    /**
     * Trace data of current structure.
     * 
     * @param pContext - Processing context.
     * @param pCst - Cst data.
     */
    protected override onProcess(pContext: AbstractSyntaxTreeContext, pCst: StructDeclarationCst): StructDeclarationAstData {
        return {
            // Create attribute list.
            attributes: new AttributeListAst(pCst.attributeList, this).process(pContext),
            name: pCst.name,

            // Create every property.
            properties: pCst.properties.map((pPropertyCst) => {
                return new StructPropertyDeclarationAst(pPropertyCst, this).process(pContext);
            })
        };
    }
}

export type StructDeclarationAstData = {
    name: string;
    properties: ReadonlyArray<StructPropertyDeclarationAst>;
} & DeclarationAstData;