import { BlockStatementAst, type BlockStatementAstData } from '../../../../abstract_syntax_tree/statement/execution/block-statement-ast.ts';
import { VariableDeclarationStatementAst } from '../../../../abstract_syntax_tree/statement/execution/variable-declaration-statement-ast.ts';
import { PgslValidatorProcessor } from '../../../pgsl-validator-processor.ts';

/**
 * Validation processor of BlockStatementAst.
 */
export class BlockStatementAstValidationProcessor extends PgslValidatorProcessor<BlockStatementAst> {
    /**
     * The target syntax tree constructor that this processor handles.
     */
    public get target(): typeof BlockStatementAst {
        return BlockStatementAst;
    }

    /**
     * Validates the PGSL block statement syntax tree.
     * 
     * @param pData - The syntax tree data to validate.
     */
    protected override onValidate(pData: BlockStatementAstData): void {
        // Map for already declared variables.
        const lVariableNames: Set<string> = new Set<string>();

        // Validate each statement of the block.
        for (const lStatement of pData.statementList) {
            this.validateAst(lStatement);

            // Validate that this block scope does not contains two variables with the same name.
            if (lStatement instanceof VariableDeclarationStatementAst) {
                if (lVariableNames.has(lStatement.name)) {
                    this.pushIncident(`Variable with name "${lStatement.name}" already defined.`, lStatement);
                }
                lVariableNames.add(lStatement.name);
            }
        }
    }
}
