import { EnumUtil, Exception } from '@kartoffelgames/core';
import type { ExpressionCst } from '../../../concrete_syntax_tree/expression.type.ts';
import type { AssignmentStatementCst } from '../../../concrete_syntax_tree/statement.type.ts';
import { PgslAssignment } from '../../../enum/pgsl-assignment.enum.ts';
import { PgslOperator } from '../../../enum/pgsl-operator.enum.ts';
import type { AbstractSyntaxTreeContext } from '../../abstract-syntax-tree-context.ts';
import { ExpressionAstBuilder } from '../../expression/expression-ast-builder.ts';
import type { IExpressionAst } from '../../expression/i-expression-ast.interface.ts';
import type { BasePgslType } from '../../type/definition/base-pgsl-type.ts';
import { BaseStatementAst, StatementAstControlFlow, type StatementAstData } from '../base-statement-ast.ts';

/**
 * PGSL structure holding a assignment statement.
 */
export class AssignmentStatementAst extends BaseStatementAst<AssignmentStatementCst, AssignmentStatementAstData> {
    /**
     * Validate data of current structure.
     * 
     * @param pContext - Validation context.
     * @param pCst - Cst data.
     */
    protected onProcess(pContext: AbstractSyntaxTreeContext, pCst: AssignmentStatementCst): AssignmentStatementAstData {
        // Try to parse assignment. The parser only allows known assignment operators.
        const lAssignment: PgslAssignment | undefined = EnumUtil.cast(PgslAssignment, pCst.assignment);
        if (!lAssignment) {
            throw new Exception(`Assignment "${pCst.assignment}" is not known.`, this);
        }

        // Build variable expression.
        const lVariable: IExpressionAst = ExpressionAstBuilder.build(pCst.variable).process(pContext);

        // Special assignments must validate that the variable type supports the operation.
        const lExpressionCst: ExpressionCst = (() => {
            const [lCoreOperator, lOperatorType] = this.coreOperatorOfAssignment(lAssignment);
            if (lOperatorType === 'none') {
                return pCst.expression;
            }

            return {
                type: lOperatorType,
                range: pCst.range,
                left: pCst.variable,
                operator: lCoreOperator,
                right: pCst.expression
            } as ExpressionCst<'ArithmeticExpression' | 'BinaryExpression'>;
        })();

        // Build expression expression.
        const lExpression: IExpressionAst = ExpressionAstBuilder.build(lExpressionCst).process(pContext);

        return {
            // Statement data.
            assignment: lAssignment,
            variable: lVariable,

            // Build the real expression that should be assigned.
            expression: ExpressionAstBuilder.build(pCst.expression).process(pContext),

            // Type that gets assigned, the operation result type for special assignments.
            resultType: lExpression.data.resolveType,

            // Static behaviour.
            controlFlow: [StatementAstControlFlow.Next]
        };
    }

    /**
     * Get the core operator of a expression type.
     * 
     * @param pAssignment - Assignement type.
     * 
     * @returns Operator of assignment and the resulting expression. 
     */
    private coreOperatorOfAssignment(pAssignment: PgslAssignment): [PgslOperator | null, AssignmentStatementAstDataOperatorType] {
        switch (pAssignment) {
            case PgslAssignment.Assignment:
                return [null, 'none'];
            case PgslAssignment.AssignmentPlus:
                return [PgslOperator.Plus, 'ArithmeticExpression'];
            case PgslAssignment.AssignmentMinus:
                return [PgslOperator.Minus, 'ArithmeticExpression'];
            case PgslAssignment.AssignmentMultiply:
                return [PgslOperator.Multiply, 'ArithmeticExpression'];
            case PgslAssignment.AssignmentDivide:
                return [PgslOperator.Divide, 'ArithmeticExpression'];
            case PgslAssignment.AssignmentModulo:
                return [PgslOperator.Modulo, 'ArithmeticExpression'];
            case PgslAssignment.AssignmentBinaryAnd:
                return [PgslOperator.BinaryAnd, 'BinaryExpression'];
            case PgslAssignment.AssignmentBinaryOr:
                return [PgslOperator.BinaryOr, 'BinaryExpression'];
            case PgslAssignment.AssignmentBinaryXor:
                return [PgslOperator.BinaryXor, 'BinaryExpression'];
            case PgslAssignment.AssignmentShiftRight:
                return [PgslOperator.ShiftRight, 'BinaryExpression'];
            case PgslAssignment.AssignmentShiftLeft:
                return [PgslOperator.ShiftLeft, 'BinaryExpression'];
        }
    }
}

type AssignmentStatementAstDataOperatorType = 'ArithmeticExpression' | 'BinaryExpression' | 'none';

export type AssignmentStatementAstData = {
    assignment: PgslAssignment;
    variable: IExpressionAst;
    expression: IExpressionAst;
    resultType: BasePgslType;
} & StatementAstData;