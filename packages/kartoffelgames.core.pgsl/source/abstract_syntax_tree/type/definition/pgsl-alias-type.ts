import { AliasDeclarationAst } from "../../declaration/alias-declaration-ast.ts";
import type { IExpressionAst } from '../../expression/i-expression-ast.interface.ts';
import { BasePgslType } from './base-pgsl-type.ts';

/**
 * Alias type definition..
 */
export class PgslAliasType extends BasePgslType {
    /**
     * Type names for all available alias types.
     */
    // eslint-disable-next-line @typescript-eslint/explicit-module-boundary-types
    public static get typeName() {
        return {
            // Should not be used.. but every other file has it too. So i place it here.
            alias: '*alias*',
        } as const;
    }

    /**
     * Get a string identification for the type.
     *
     * @param pAliasDeclaration - Declaration of the alias type.
     *
     * @returns The type identification.
     */
    public static identifierOf(pAliasDeclaration: AliasDeclarationAst): string {
        return PgslAliasType.typeName.alias + '[' + pAliasDeclaration.name + ']';
    }

    private readonly mAliasDeclaration: AliasDeclarationAst;
    private readonly mUnderlyingType: BasePgslType;

    /**
     * Gets the declaration of the alias type.
     *
     * @returns The enum declaration.
     */
    public get declaration(): AliasDeclarationAst {
        return this.mAliasDeclaration;
    }

    /**
     * Gets the underlying type that this alias type maps to.
     * 
     * @returns The underlying PGSL type.
     */
    public get underlyingType(): BasePgslType {
        return this.mUnderlyingType;
    }
    
    /**
     * Constructor for alias type.
     * 
     * @param pAliasDeclaration - Declaration of the alias type.
     */
    public constructor(pAliasDeclaration: AliasDeclarationAst) {
        // Create the underlying type first.
        const lUnderlyingType: BasePgslType = pAliasDeclaration.data.typeDeclaration.data.type;

        // Copy any kind information from underlying type.
        super(lUnderlyingType.kind, {
            typeName: pAliasDeclaration.name
        });

        // Set declaration.
        this.mUnderlyingType = lUnderlyingType;
        this.mAliasDeclaration = pAliasDeclaration;
    }

    /**
     * Get this types convertion rank to another type.
     * 
     * @param pTarget - Conversion target type.
     * 
     * @returns the conversation rank from this type to the specified.
     */
    public conversionRankTo(pTarget: BasePgslType): number {
        // Check if aliased type is implicit castable into target type.
        return this.underlyingType.conversionRankTo(pTarget);
    }

    /**
     * Compare this alias type with a target type for equality.
     * Alias types are equal if their underlying types and the target type are equal.
     * 
     * @param pTarget - Target comparison type. 
     * 
     * @returns True when both types have the same underlying type.
     */
    public equals(pTarget: BasePgslType): pTarget is this {
        // At this point we assume that both share the same class.
        const lTarget: PgslAliasType = pTarget as PgslAliasType;

        // Check if the underlying type equals the target type.
        return this.mUnderlyingType.equals(lTarget.underlyingType);
    }
}