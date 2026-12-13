import { CanvasNode, CanvasGroup, Connection } from '../types';
import { t } from '../i18n';

export interface Template {
  id: string;
  name: string;
  description: string;
  isSystem?: boolean;
  category: 'workflow' | 'collaboration' | 'brainstorm' | 'custom';
  nodes: CanvasNode[];
  groups: CanvasGroup[];
  connections: Connection[];
}

/** Builds the system templates for the locale currently projected by the host. */
export function getSystemTemplates(): Template[] {
  return [
    {
      id: 'sys-sequential-chain',
      name: t('agents.canvas.templates.sequential.name'),
      description: t('agents.canvas.templates.sequential.description'),
      isSystem: true,
      category: 'workflow',
      nodes: [
        {
          id: 'seq-node-1',
          type: 'text',
          x: 100,
          y: 150,
          width: 280,
          height: 250,
          title: t('agents.canvas.templates.sequential.node1.title'),
          content: t('agents.canvas.templates.sequential.node1.content')
        },
        {
          id: 'seq-node-2',
          type: 'image-gen',
          x: 460,
          y: 150,
          width: 260,
          height: 300,
          title: t('agents.canvas.templates.sequential.node2.title'),
          prompt: 'A cinematic shot of a futuristic cyberpunk laboratory with neon lights, holographic displays, highly detailed, 8k resolution',
          model: 'Gemini 2.5 Flash',
          ratio: '16:9',
          status: 'idle'
        },
        {
          id: 'seq-node-3',
          type: 'video-gen',
          x: 820,
          y: 150,
          width: 260,
          height: 190,
          title: t('agents.canvas.templates.sequential.node3.title'),
          prompt: 'The holographic displays flicking, subtle steam rises from tubes, slow camera zoom-in',
          model: 'Veo 2.0',
          ratio: '16:9',
          status: 'idle'
        }
      ],
      groups: [
        {
          id: 'seq-group-1',
          title: t('agents.canvas.templates.sequential.group.title'),
          color: 'cyan',
          x: 50,
          y: 60,
          width: 1100,
          height: 520,
          nodeIds: ['seq-node-1', 'seq-node-2', 'seq-node-3']
        }
      ],
      connections: [
        { id: 'seq-conn-1', fromNodeId: 'seq-node-1', toNodeId: 'seq-node-2' },
        { id: 'seq-conn-2', fromNodeId: 'seq-node-2', toNodeId: 'seq-node-3' }
      ]
    },
    {
      id: 'sys-agent-swarm',
      name: t('agents.canvas.templates.swarm.name'),
      description: t('agents.canvas.templates.swarm.description'),
      isSystem: true,
      category: 'collaboration',
      nodes: [
        {
          id: 'swarm-node-1',
          type: 'text',
          x: 100,
          y: 280,
          width: 280,
          height: 220,
          title: t('agents.canvas.templates.swarm.node1.title'),
          content: t('agents.canvas.templates.swarm.node1.content')
        },
        {
          id: 'swarm-node-2',
          type: 'text',
          x: 480,
          y: 50,
          width: 280,
          height: 180,
          title: t('agents.canvas.templates.swarm.node2.title'),
          content: t('agents.canvas.templates.swarm.node2.content')
        },
        {
          id: 'swarm-node-3',
          type: 'image-gen',
          x: 480,
          y: 280,
          width: 260,
          height: 300,
          title: t('agents.canvas.templates.swarm.node3.title'),
          prompt: 'Futuristic warm living room, glowing smart home device hub in center, cozy modern aesthetics, photorealistic',
          model: 'Gemini 2.5 Flash',
          ratio: '16:9',
          status: 'idle'
        },
        {
          id: 'swarm-node-4',
          type: 'video-gen',
          x: 480,
          y: 680,
          width: 260,
          height: 190,
          title: t('agents.canvas.templates.swarm.node4.title'),
          prompt: 'Subtle light pulsing on a futuristic cozy smart home router, warm atmospheric lighting, high definition',
          model: 'Veo 2.0',
          ratio: '16:9',
          status: 'idle'
        }
      ],
      groups: [
        {
          id: 'swarm-group-1',
          title: t('agents.canvas.templates.swarm.group.title'),
          color: 'violet',
          x: 50,
          y: -10,
          width: 780,
          height: 1110,
          nodeIds: ['swarm-node-1', 'swarm-node-2', 'swarm-node-3', 'swarm-node-4']
        }
      ],
      connections: [
        { id: 'swarm-conn-1', fromNodeId: 'swarm-node-1', toNodeId: 'swarm-node-2' },
        { id: 'swarm-conn-2', fromNodeId: 'swarm-node-1', toNodeId: 'swarm-node-3' },
        { id: 'swarm-conn-3', fromNodeId: 'swarm-node-1', toNodeId: 'swarm-node-4' }
      ]
    },
    {
      id: 'sys-agent-debate',
      name: t('agents.canvas.templates.debate.name'),
      description: t('agents.canvas.templates.debate.description'),
      isSystem: true,
      category: 'collaboration',
      nodes: [
        {
          id: 'deb-node-1',
          type: 'text',
          x: 100,
          y: 240,
          width: 280,
          height: 200,
          title: t('agents.canvas.templates.debate.node1.title'),
          content: t('agents.canvas.templates.debate.node1.content')
        },
        {
          id: 'deb-node-2',
          type: 'text',
          x: 460,
          y: 50,
          width: 280,
          height: 240,
          title: t('agents.canvas.templates.debate.node2.title'),
          content: t('agents.canvas.templates.debate.node2.content')
        },
        {
          id: 'deb-node-3',
          type: 'text',
          x: 460,
          y: 350,
          width: 280,
          height: 240,
          title: t('agents.canvas.templates.debate.node3.title'),
          content: t('agents.canvas.templates.debate.node3.content')
        },
        {
          id: 'deb-node-4',
          type: 'text',
          x: 820,
          y: 240,
          width: 280,
          height: 220,
          title: t('agents.canvas.templates.debate.node4.title'),
          content: t('agents.canvas.templates.debate.node4.content')
        }
      ],
      groups: [
        {
          id: 'deb-group-1',
          title: t('agents.canvas.templates.debate.group.title'),
          color: 'pink',
          x: 50,
          y: -10,
          width: 1110,
          height: 660,
          nodeIds: ['deb-node-1', 'deb-node-2', 'deb-node-3', 'deb-node-4']
        }
      ],
      connections: [
        { id: 'deb-conn-1', fromNodeId: 'deb-node-1', toNodeId: 'deb-node-2' },
        { id: 'deb-conn-2', fromNodeId: 'deb-node-1', toNodeId: 'deb-node-3' },
        { id: 'deb-conn-3', fromNodeId: 'deb-node-2', toNodeId: 'deb-node-4' },
        { id: 'deb-conn-4', fromNodeId: 'deb-node-3', toNodeId: 'deb-node-4' }
      ]
    },
    {
      id: 'sys-bento-brainstorm',
      name: t('agents.canvas.templates.bento.name'),
      description: t('agents.canvas.templates.bento.description'),
      isSystem: true,
      category: 'brainstorm',
      nodes: [
        {
          id: 'bento-node-1',
          type: 'text',
          x: 100,
          y: 260,
          width: 280,
          height: 180,
          title: t('agents.canvas.templates.bento.node1.title'),
          content: t('agents.canvas.templates.bento.node1.content')
        },
        {
          id: 'bento-node-2',
          type: 'sticky',
          x: 460,
          y: 40,
          width: 200,
          height: 160,
          title: t('agents.canvas.templates.bento.node2.title'),
          content: t('agents.canvas.templates.bento.node2.content'),
          color: 'yellow'
        },
        {
          id: 'bento-node-3',
          type: 'sticky',
          x: 460,
          y: 220,
          width: 200,
          height: 160,
          title: t('agents.canvas.templates.bento.node3.title'),
          content: t('agents.canvas.templates.bento.node3.content'),
          color: 'pink'
        },
        {
          id: 'bento-node-4',
          type: 'sticky',
          x: 460,
          y: 400,
          width: 200,
          height: 160,
          title: t('agents.canvas.templates.bento.node4.title'),
          content: t('agents.canvas.templates.bento.node4.content'),
          color: 'cyan'
        },
        {
          id: 'bento-node-5',
          type: 'sticky',
          x: 460,
          y: 580,
          width: 200,
          height: 160,
          title: t('agents.canvas.templates.bento.node5.title'),
          content: t('agents.canvas.templates.bento.node5.content'),
          color: 'emerald'
        }
      ],
      groups: [],
      connections: [
        { id: 'bento-conn-1', fromNodeId: 'bento-node-1', toNodeId: 'bento-node-2' },
        { id: 'bento-conn-2', fromNodeId: 'bento-node-1', toNodeId: 'bento-node-3' },
        { id: 'bento-conn-3', fromNodeId: 'bento-node-1', toNodeId: 'bento-node-4' },
        { id: 'bento-conn-4', fromNodeId: 'bento-node-1', toNodeId: 'bento-node-5' }
      ]
    }
  ];
}
