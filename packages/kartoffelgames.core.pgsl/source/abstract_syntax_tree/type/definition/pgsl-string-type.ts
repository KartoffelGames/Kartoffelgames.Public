import { BasePgslType, BasePgslTypeKind } from './base-pgsl-type.ts';

/**
 * String type definition.
 */
export class PgslStringType extends BasePgslType {
    /**
     * Type names for string types.
     */
    // eslint-disable-next-line @typescript-eslint/explicit-module-boundary-types
    public static get typeName() {
        return {
            string: 'string'
        } as const;
    }

    /**
     * Get a string identification for the type.
     * 
     * @returns The type identification.
     */
    public static identifierOf(): string {
        return PgslStringType.typeName.string;
    }

    /**
     * Underlying type of this type.
     */
    public override get underlyingType(): BasePgslType {
        return this;
    }

    /**
     * Constructor for string type.
     */
    public constructor() {
        // Create and use meta.
        super(BasePgslTypeKind.String | BasePgslTypeKind.Concrete, {
            typeName: PgslStringType.identifierOf()
        });
    }

    /**
     * Get this types convertion rank to another type.
     * A string only converts into another string.
     * 
     * @param pTarget - Conversion target type.
     * 
     * @returns Zero for another string, infinity for anything else.
     */
    public override conversionRankTo(pTarget: BasePgslType): number {
        if (this.equals(pTarget.underlyingType)) {
            return 0;
        }

        return Number.POSITIVE_INFINITY;
    }

    /**
     * Check if type is equal to target type.
     * 
     * @param pTarget - Target type.
     * 
     * @returns True when the target is a string type.
     */
    public override equals(pTarget: BasePgslType): pTarget is this {
        return this.isSameTypeClass(pTarget.underlyingType);
    }
}
