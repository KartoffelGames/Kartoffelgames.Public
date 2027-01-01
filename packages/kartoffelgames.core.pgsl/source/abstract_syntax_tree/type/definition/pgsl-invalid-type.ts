import { BasePgslType, BasePgslTypeKind } from './base-pgsl-type.ts';

/**
 * Invalid type definition.
 * Used as a fallback when type resolution fails or on other errors.
 */
export class PgslInvalidType extends BasePgslType {
    /**
     * Type names for invalid types.
     */
    // eslint-disable-next-line @typescript-eslint/explicit-module-boundary-types
    public static get typeName() {
        return {
            invalid: '*Invalid*' // Should never be written.
        } as const;
    }

    /**
     * Get a string identification for the type.
     * 
     * @returns The type identification.
     */
    public static identifierOf(): string {
        return PgslInvalidType.typeName.invalid;
    }

    /**
     * Underlying type of this type.
     */
    public override get underlyingType(): BasePgslType {
        return this;
    }

    /**
     * Constructor for invalid type.
     */
    public constructor() {
        // Create and use meta.
        super(BasePgslTypeKind.Invalid, {
            typeName: PgslInvalidType.identifierOf()
        });
    }

    /**
     * Get this types convertion rank to another type.
     * An invalid type can never be converted to any type.
     * 
     * @param _pTarget - Conversion target type.
     * 
     * @returns Always infinity.
     */
    public override conversionRankTo(_pTarget: BasePgslType): number {
        return Number.POSITIVE_INFINITY;
    }

    /**
     * Check if this invalid type is equal to the target type.
     * Invalid types are never equal to any type, including other invalid types.
     * 
     * @param _pTarget - Target type to compare against.
     * 
     * @returns false.
     */
    public override equals(_pTarget: BasePgslType): _pTarget is this {
        return false;
    }
}
