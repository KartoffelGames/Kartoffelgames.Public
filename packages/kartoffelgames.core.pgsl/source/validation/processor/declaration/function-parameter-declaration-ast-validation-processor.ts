import { FunctionParameterDeclarationAst, type FunctionParameterDeclarationAstData } from '../../../abstract_syntax_tree/declaration/function-parameter-declaration-ast.ts';
import { type BasePgslType, BasePgslTypeKind } from '../../../abstract_syntax_tree/type/definition/base-pgsl-type.ts';
import { PgslValidatorProcessor } from '../../pgsl-validator-processor.ts';

/**
 * Validation processor of FunctionParameterDeclarationAst.
 */
export class FunctionParameterDeclarationAstValidationProcessor extends PgslValidatorProcessor<FunctionParameterDeclarationAst> {
    /**
     * The target syntax tree constructor that this processor handles.
     */
    public get target(): typeof FunctionParameterDeclarationAst {
        return FunctionParameterDeclarationAst;
    }

    /**
     * Validates the PGSL function parameter declaration syntax tree.
     *
     * @param pData - The syntax tree data to validate.
     */
    protected override onValidate(pData: FunctionParameterDeclarationAstData): void {
        // Validate the child type declaration.
        this.validateAst(pData.typeDeclaration);

        // Validate that the parameter name does not start with two underscores.
        if (pData.name.startsWith('__')) {
            this.pushIncident(`Name "${pData.name}" must not start with two underscores.`);
        }

        // Validate that the parameter name does not contain the reserved name part __GENERIC__.
        if (pData.name.includes('__GENERIC__')) {
            this.pushIncident(`Name "${pData.name}" must not contain the reserved name part "__GENERIC__".`);
        }

        // Validate that the parameter name does not contain the reserved name part __CATCH__.
        if (pData.name.includes('__CATCH__')) {
            this.pushIncident(`Name "${pData.name}" must not contain the reserved name part "__CATCH__".`);
        }

        // Validate that the parameter type is constructible, a pointer, a texture or a sampler.
        const lParameterType: BasePgslType = pData.type;
        if (!lParameterType.isKind(BasePgslTypeKind.Constructible) && !lParameterType.isKind(BasePgslTypeKind.Pointer) && !lParameterType.isKind(BasePgslTypeKind.Texture) && !lParameterType.isKind(BasePgslTypeKind.Sampler)) {
            this.pushIncident(`Parameter type must be constructible, a pointer, a texture or a sampler.`, pData.typeDeclaration);
        }
    }
}
