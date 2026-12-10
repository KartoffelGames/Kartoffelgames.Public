import { FunctionParameterDeclarationAst } from '../../../abstract_syntax_tree/declaration/function-parameter-declaration-ast.ts';
import { TranspilerProcessor } from '../../transpiler-processor.ts';
import { WgslTranspiler } from '../wgsl-transpiler.ts';

export class FunctionParameterDeclarationAstTranspilerProcessor extends TranspilerProcessor<FunctionParameterDeclarationAst> {
    /**
     * Gets the target class this processor can handle.
     *
     * @returns The constructor of the target class.
     */
    public get target(): typeof FunctionParameterDeclarationAst {
        return FunctionParameterDeclarationAst;
    }

    /**
     * Transpile current function parameter declaration into a string.
     *
     * @param pInstance - Instance to process.
     *
     * @returns Transpiled string.
     */
    protected override onProcess(pInstance: FunctionParameterDeclarationAst): string {
        return `${WgslTranspiler.escapeName(pInstance.data.name)}:${this.transpileAst(pInstance.data.typeDeclaration)}`;
    }
}
