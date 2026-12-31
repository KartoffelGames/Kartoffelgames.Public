import { StructPropertyDeclarationAst } from '../../../abstract_syntax_tree/declaration/struct-property-declaration-ast.ts';
import { AttributeListAst } from "../../../abstract_syntax_tree/general/attribute-list-ast.ts";
import { PgslBuildInType } from '../../../abstract_syntax_tree/type/definition/pgsl-build-in-type.ts';
import { PgslInterpolateSamplingEnum } from '../../../feature_set/enum/pgsl-interpolate-sampling-enum.ts';
import { PgslInterpolateTypeEnum } from '../../../feature_set/enum/pgsl-interpolate-type-enum.ts';
import { TranspilerProcessor } from '../../transpiler-processor.ts';
import { WgslTranspiler } from '../wgsl-transpiler.ts';

export class StructPropertyDeclarationAstTranspilerProcessor extends TranspilerProcessor<StructPropertyDeclarationAst> {
    /**
     * Returns the target type for this processor.
     */
    public get target(): typeof StructPropertyDeclarationAst {
        return StructPropertyDeclarationAst;
    }

    /**
     * Transpile current struct declaration property into a string.
     * 
     * @param pInstance - Instance to process.
     *
     * @returns Transpiled WGSL code.
     */
    protected override onProcess(pInstance: StructPropertyDeclarationAst): string {
        // Transpile property type.
        const lTypeTranspilation: string = this.transpileAst(pInstance.data.typeDeclaration);

        // Create result array.
        const lAttributeParts: Array<[string, string]> = new Array<[string, string]>();

        // Builtin types handling. Adding required attribute metadata.
        if (pInstance.data.typeDeclaration.data.buildIn) {
            switch (pInstance.data.typeDeclaration.data.buildIn) {
                case PgslBuildInType.typeName.vertexIndex: lAttributeParts.push(['builtin', 'vertex_index']); break;
                case PgslBuildInType.typeName.instanceIndex: lAttributeParts.push(['builtin', 'instance_index']); break;
                case PgslBuildInType.typeName.position: lAttributeParts.push(['builtin', 'position']); break;
                case PgslBuildInType.typeName.frontFacing: lAttributeParts.push(['builtin', 'front_facing']); break;
                case PgslBuildInType.typeName.fragDepth: lAttributeParts.push(['builtin', 'frag_depth']); break;
                case PgslBuildInType.typeName.sampleIndex: lAttributeParts.push(['builtin', 'sample_index']); break;
                case PgslBuildInType.typeName.sampleMask: lAttributeParts.push(['builtin', 'sample_mask']); break;
                case PgslBuildInType.typeName.localInvocationId: lAttributeParts.push(['builtin', 'local_invocation_id']); break;
                case PgslBuildInType.typeName.localInvocationIndex: lAttributeParts.push(['builtin', 'local_invocation_index']); break;
                case PgslBuildInType.typeName.globalInvocationId: lAttributeParts.push(['builtin', 'global_invocation_id']); break;
                case PgslBuildInType.typeName.workgroupId: lAttributeParts.push(['builtin', 'workgroup_id']); break;
                case PgslBuildInType.typeName.numWorkgroups: lAttributeParts.push(['builtin', 'num_workgroups']); break;
                case PgslBuildInType.typeName.clipDistances: lAttributeParts.push(['builtin', 'clip_distances']); break;
                case PgslBuildInType.typeName.primitiveIndex: lAttributeParts.push(['builtin', 'primitive_index']); break;
            }

            // Register name as used symbol.
            this.meta.useSymbol(pInstance.data.typeDeclaration.data.buildIn);
        }

        // Transpile attribute list based on set meta data.
        if (typeof pInstance.data.meta.alignment !== 'undefined') {
            // Register name as used symbol.
            this.meta.useSymbol(AttributeListAst.attributeNames.align);

            lAttributeParts.push(['align', pInstance.data.meta.alignment.toString()]);
        }
        if (typeof pInstance.data.meta.blendSrc !== 'undefined') {
            // Register name as used symbol.
            this.meta.useSymbol(AttributeListAst.attributeNames.blendSource);

            lAttributeParts.push(['blend_src', pInstance.data.meta.blendSrc.toString()]);
        }
        if (pInstance.data.meta.locationName) {
            // Register name as used symbol.
            this.meta.useSymbol(AttributeListAst.attributeNames.location);

            // Create new location index for this property.
            const lLocationIndex: number = this.meta.createLocationFor(pInstance.struct, pInstance);
            lAttributeParts.push(['location', lLocationIndex.toString()]);
        }
        if (typeof pInstance.data.meta.size !== 'undefined') {
            // Register name as used symbol.
            this.meta.useSymbol(AttributeListAst.attributeNames.size);

            lAttributeParts.push(['size', pInstance.data.meta.size.toString()]);
        }
        if (typeof pInstance.data.meta.interpolation !== 'undefined') {
            // Register name as used symbol.
            this.meta.useSymbol(AttributeListAst.attributeNames.interpolate);

            // Convert interpolation type to string.
            const lInterpolationTypeString: string = (() => {
                // Register name as used symbol.
                this.meta.useSymbol(pInstance.data.meta.interpolation.type);

                switch (pInstance.data.meta.interpolation.type) {
                    case PgslInterpolateTypeEnum.VALUES.Linear: return 'linear';
                    case PgslInterpolateTypeEnum.VALUES.Flat: return 'flat';
                    case PgslInterpolateTypeEnum.VALUES.Perspective: return 'perspective';
                }
            })();

            // Convert sampling type to string.
            const lSamplingTypeString: string = (() => {
                // Register name as used symbol.
                this.meta.useSymbol(pInstance.data.meta.interpolation.sampling);

                switch (pInstance.data.meta.interpolation.sampling) {
                    case PgslInterpolateSamplingEnum.VALUES.Center: return 'center';
                    case PgslInterpolateSamplingEnum.VALUES.Centroid: return 'centroid';
                    case PgslInterpolateSamplingEnum.VALUES.Either: return 'either';
                    case PgslInterpolateSamplingEnum.VALUES.First: return 'first';
                    case PgslInterpolateSamplingEnum.VALUES.Sample: return 'sample';
                }
            })();

            lAttributeParts.push(['interpolate', `${lInterpolationTypeString}, ${lSamplingTypeString}`]);
        }

        let lAttributeResult: string = '';
        for (const [lAttributeName, lAttributeValue] of lAttributeParts) {
            // Concat attribute.
            lAttributeResult += `@${lAttributeName}(${lAttributeValue})`;
        }

        // Escape and add actual property.
        return `${lAttributeResult}${WgslTranspiler.escapeName(pInstance.data.name)}:${lTypeTranspilation}`;
    }
}