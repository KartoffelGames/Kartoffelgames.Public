import { Exception } from '@kartoffelgames/core';
import type { AbstractSyntaxTree } from './abstract-syntax-tree.ts';
import type { FunctionDeclarationAst } from './declaration/function-declaration-ast.ts';
import type { DocumentAst } from './document-ast.ts';
import { ISyntaxTreeContextItem } from "./i-syntax-tree-context-item.interface.ts";
import type { IValueStoreAst } from './i-value-store-ast.interface.ts';
import type { DoWhileStatementAst } from './statement/branch/do-while-statement-ast.ts';
import type { ForStatementAst } from './statement/branch/for-statement-ast.ts';
import type { SwitchStatementAst } from './statement/branch/switch-statement-ast.ts';
import type { WhileStatementAst } from './statement/branch/while-statement-ast.ts';
import { PgslTypeCache } from './type/pgsl-type-cache.ts';

/**
 * Represents a syntax tree context for building abstract syntax trees.
 * Manages variable visibility, scope hierarchy, and value tracking within a specific scope context.
 */
export class AbstractSyntaxTreeContext {
    private readonly mBindingNames: Map<string, Map<string, number>>;
    private mDocument: DocumentAst | null;
    private mScope: AbstractSyntaxTreeScope | null;
    private readonly mTypeCache: PgslTypeCache;

    /**
     * Gets the document associated with this context.
     *
     * @returns The document AST node.
     *
     * @throws {Error} When no document is set for this context.
     */
    public get document(): DocumentAst {
        if (!this.mDocument) {
            throw new Exception(`No document is set for this context.`, this);
        }

        return this.mDocument;
    }

    /**
     * Get context types.
     */
    public get types(): PgslTypeCache {
        return this.mTypeCache;
    }

    /**
     * Creates a new syntax tree context scope.
     */
    public constructor() {
        this.mScope = null;
        this.mDocument = null;

        this.mTypeCache = new PgslTypeCache();

        // Initialize maps.
        this.mBindingNames = new Map<string, Map<string, number>>();
    }

    /**
     * Searches for a item in this scope and parent scopes.
     * Returns the value store if found, otherwise null.
     * 
     * @param pName 
     */
    public getScopeItem(pName: string): ISyntaxTreeContextItem | null {
        if (!this.mScope) {
            return null;
        }

        // Check if item exists in any scope.
        let lCurrentScope: AbstractSyntaxTreeScope | null = this.mScope;
        do {
            if (lCurrentScope.values.has(pName)) {
                return lCurrentScope.values.get(pName)!;
            }
        } while (lCurrentScope = lCurrentScope.parent); // Thats correct, assignment in condition.

        return null;
    }

    /**
     * Checks if the current scope or any parent scope is of the specified type.
     * 
     * @param pScopeType - Scope type to check for.
     * 
     * @returns True if the scope type matches, false otherwise.
     */
    public hasScope<T extends AbstractSyntaxTreeContextScopeType>(pScopeType: T): PgslSyntaxTreeTraceScopeScopeOwner<T> | null {
        if (!this.mScope) {
            return null;
        }

        // Check if value exists in any scope.
        let lCurrentScope: AbstractSyntaxTreeScope | null = this.mScope;
        do {
            // Return owner if scope type matches.
            if (lCurrentScope.type === pScopeType) {
                return lCurrentScope.owner as PgslSyntaxTreeTraceScopeScopeOwner<T>;
            }
        } while (lCurrentScope = lCurrentScope.parent); // Thats correct, assignment in condition.

        return null;
    }

    /**
     * Execute action in a new scope.
     * Creates a new scope, executes the provided action within that scope,
     * and then automatically removes the scope when the action completes.
     *
     * @typeParam T - Result type of the scope action.
     *
     * @param pType - Type of scope to create.
     * @param pScopeAction - Action to execute within the new scope.
     * @param pOwner - The owner of the scope.
     * 
     * @returns The result of the scope action.
     */
    public pushScope<T = void>(pType: AbstractSyntaxTreeContextScopeType, pScopeAction: () => T, pOwner: AbstractSyntaxTree): T {
        // Save the current scope.
        const lLastScope: AbstractSyntaxTreeScope | null = this.mScope;

        // Replace current level with new scope.
        this.mScope = {
            type: pType,
            parent: lLastScope,
            values: new Map<string, IValueStoreAst>(),
            owner: pOwner
        };

        // execute scope action and restore last scope afterwards.
        try {
            return pScopeAction();
        } finally {
            this.mScope = lLastScope;
        }
    }

    /**
     * Registers a binding name in the current context.
     * Retuns true if the binding name was newly registered, false if it already existed.
     * 
     * @param pBindGroupName - The bind group name. 
     * @param pBindingName - The binding name.
     * 
     * @returns True if the binding name was newly registered, false if it already existed.
     */
    public registerBindingName(pBindGroupName: string, pBindingName: string): boolean {
        // Create bind group map if it does not exist.
        if (!this.mBindingNames.has(pBindGroupName)) {
            this.mBindingNames.set(pBindGroupName, new Map<string, number>());
        }

        const lBindingMap: Map<string, number> = this.mBindingNames.get(pBindGroupName)!;

        // Check if binding name already exists.
        if (lBindingMap.has(pBindingName)) {
            return false;
        }

        // Register new binding name.
        lBindingMap.set(pBindingName, lBindingMap.size);
        return true;
    }

    /**
     * Sets a value in this scope.
     * 
     * @param pName - The name of the value.
     * @param pValue - The value to store.
     * 
     * @throws Error if the value already exists in this scope.
     */
    public registerScopeItem(pScopeItem: ISyntaxTreeContextItem){
        // Ensure there is an active scope.
        if (!this.mScope) {
            throw new Exception(`Cannot add value '${pScopeItem.name}' because there is no active scope.`, this);
        }

        // Throw if value already exists in this scope.
        if (this.mScope.values.has(pScopeItem.name)) {
            return false;
        }

        this.mScope.values.set(pScopeItem.name, pScopeItem);

        return true;
    }

    /**
     * Sets the document for this context.
     * 
     * @param pDocument - The document AST node to set.
     */
    public setDocument(pDocument: DocumentAst): void {
        if (this.mDocument) {
            throw new Exception(`Document is already set for this scope.`, this);
        }

        this.mDocument = pDocument;
    }
}

type AbstractSyntaxTreeScope = {
    type: AbstractSyntaxTreeContextScopeType;
    parent: AbstractSyntaxTreeScope | null;
    values: Map<string, ISyntaxTreeContextItem>;
    owner: AbstractSyntaxTree;
};

export type AbstractSyntaxTreeSymbolUsageName = string;

export type PgslSyntaxTreeTraceScopeScopeOwner<T extends AbstractSyntaxTreeContextScopeType> =
    T extends 'function' ? FunctionDeclarationAst :
    T extends 'global' ? DocumentAst :
    T extends 'loop' ? (DoWhileStatementAst | ForStatementAst | WhileStatementAst) :
    T extends 'switch' ? SwitchStatementAst :
    T extends 'inherit' ? AbstractSyntaxTree : never;

/**
 * Type representing different kinds of scopes in PGSL syntax tree tracing.
 * 
 * - `global`: The global/document scope
 * - `function`: Function body scope
 * - `loop`: Loop body scope (for, while, etc.)
 * - `inherit`: Scope that inherits from parent without creating new variable binding level
 */
export type AbstractSyntaxTreeContextScopeType = 'global' | 'function' | 'loop' | 'switch' | 'inherit';
