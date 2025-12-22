import type { VisualWorkflow } from '../types/comfyui';

export const simpleWorkflow: VisualWorkflow = {
    nodes: [
        {
            id: '4',
            type: 'comfyNode',
            position: { x: 50, y: 50 },
            data: {
                classType: 'CheckpointLoaderSimple',
                inputs: {
                    ckpt_name: 'miaomiaoRealskin_epsV13.safetensors'
                },
                label: 'Load Checkpoint'
            }
        },
        {
            id: '5',
            type: 'comfyNode',
            position: { x: 50, y: 300 },
            data: {
                classType: 'EmptyLatentImage',
                inputs: {
                    width: 512,
                    height: 512,
                    batch_size: 1
                },
                label: 'Empty Latent Image'
            }
        },
        {
            id: '6',
            type: 'comfyNode',
            position: { x: 400, y: 50 },
            data: {
                classType: 'CLIPTextEncode',
                inputs: {
                    text: 'beautiful scenery nature glass bottle landscape, purple galaxy bottle,'
                },
                label: 'Positive Prompt'
            }
        },
        {
            id: '7',
            type: 'comfyNode',
            position: { x: 400, y: 300 },
            data: {
                classType: 'CLIPTextEncode',
                inputs: {
                    text: 'text, watermark'
                },
                label: 'Negative Prompt'
            }
        },
        {
            id: '3',
            type: 'comfyNode',
            position: { x: 800, y: 150 },
            data: {
                classType: 'KSampler',
                inputs: {
                    seed: 156680208700286,
                    steps: 20,
                    cfg: 8,
                    sampler_name: 'euler',
                    scheduler: 'normal',
                    denoise: 1
                },
                label: 'KSampler'
            }
        },
        {
            id: '8',
            type: 'comfyNode',
            position: { x: 1150, y: 150 },
            data: {
                classType: 'VAEDecode',
                inputs: {
                    // samples and vae are connected via edges
                },
                label: 'VAE Decode'
            }
        },
        {
            id: '9',
            type: 'comfyNode',
            position: { x: 1450, y: 150 },
            data: {
                classType: 'SaveImage',
                inputs: {
                    filename_prefix: 'ComfyUI'
                    // images connected via edge
                },
                label: 'Save Image'
            }
        }
    ],
    edges: [
        { id: 'e1', source: '4', target: '6', sourceHandle: 'output_1', targetHandle: 'clip' },
        { id: 'e2', source: '4', target: '7', sourceHandle: 'output_1', targetHandle: 'clip' },
        { id: 'e3', source: '4', target: '3', sourceHandle: 'output_0', targetHandle: 'model' },
        { id: 'e4', source: '4', target: '8', sourceHandle: 'output_2', targetHandle: 'vae' },
        { id: 'e5', source: '5', target: '3', sourceHandle: 'output_0', targetHandle: 'latent_image' },
        { id: 'e6', source: '6', target: '3', sourceHandle: 'output_0', targetHandle: 'positive' },
        { id: 'e7', source: '7', target: '3', sourceHandle: 'output_0', targetHandle: 'negative' },
        { id: 'e8', source: '3', target: '8', sourceHandle: 'output_0', targetHandle: 'samples' },
        { id: 'e9', source: '8', target: '9', sourceHandle: 'output_0', targetHandle: 'images' }
    ]
};
