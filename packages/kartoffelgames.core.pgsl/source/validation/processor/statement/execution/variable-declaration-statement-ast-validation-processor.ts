import { VariableDeclarationStatementAst, type VariableDeclarationStatementAstData } from '../../../../abstract_syntax_tree/statement/execution/variable-declaration-statement-ast.ts';
import { BasePgslTypeKind } from '../../../../abstract_syntax_tree/type/definition/base-pgsl-type.ts';
import { PgslPointerType } from '../../../../abstract_syntax_tree/type/definition/pgsl-pointer-type.ts';
import { PgslDeclarationType } from '../../../../enum/pgsl-declaration-type.enum.ts';
import { PgslValidatorProcessor } from '../../../pgsl-validator-processor.ts';

/**
 * Validation processor of VariableDeclarationStatementAst.
 */
export class VariableDeclarationStatementAstValidationProcessor extends PgslValidatorProcessor<VariableDeclarationStatementAst> {
    /**
     * The target syntax tree constructor that this processor handles.
     */
    public get target(): typeof VariableDeclarationStatementAst {
        return VariableDeclarationStatementAst;
    }

    /**
     * Validates the PGSL variable declaration statement syntax tree.
     * 
     * @param pData - The syntax tree data to validate.
     */
    protected override onValidate(pData: VariableDeclarationStatementAstData): void {
        // Validate the child type declaration.
        this.validateAst(pData.typeDeclaration);

        // Validate the child initializer expression when present.
        if (pData.expression) {
            this.validateAst(pData.expression);
        }

        // Create list of all block declaration types.
        const lDeclarationTypeList: Array<PgslDeclarationType> = [
            PgslDeclarationType.Const,
            PgslDeclarationType.Let
        ];

        // Validate.
        if (!lDeclarationTypeList.includes(pData.declarationType)) {
            this.pushIncident(`Declaration type "${pData.declarationType}" can not be used for block variable declarations.`);
        }

        // TODO: Validate that the variable name does not start with two underscores, which WGSL reserves (new).
        // TODO: Validate that the variable name is none of fn, override, non_coherent and noncoherent, the WGSL keywords and reserved words that the PGSL lexer accepts as identifiers (new).
        // TODO: Validate that the variable name is not a WGSL predeclared type, enumerant or built-in function name like f32, vec3, read or min, which the variable would shadow in the rest of its transpiled scope (new).
        // TODO: Validate that the variable name is not the name of a function or struct declaration, which the variable would shadow in the rest of its transpiled scope while PGSL still resolves calls and type names to that declaration (new).
        // TODO: Validate that the variable name does not contain the reserved name part __GENERIC__ (new).

        // Validate const value need to have a initialization.
        if (pData.declarationType === PgslDeclarationType.Const && !pData.expression) {
            this.pushIncident(`Constants need a initializer value.`);
        }

        // Value validation does not apply to pointers.
        if (!(pData.type instanceof PgslPointerType)) {
            // Type needs to be storable.
            if (!pData.type.isKind(BasePgslTypeKind.Constructible)) {
                this.pushIncident(`Type is not constructible type.`);
            }
        }

        // TODO: Validate that a variable of pointer type is declared with const, because let emits a WGSL var and a var cannot hold a pointer (new).

        // Validate same type.
        if (pData.expression && pData.expression.data.resolveType.conversionRankTo(pData.type) === Number.POSITIVE_INFINITY) {
            this.pushIncident(`Expression values type can't be converted to variables type.`, pData.expression);
        }

        // TODO: Validate that a constant initializer value is representable in the declared type, e.g. no negative value for uint and no value outside the range of int, uint, float or float16 (new).
    }
}
