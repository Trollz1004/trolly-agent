/**
 * Fleet map for Trolly.
 *
 * - This machine (i9, 64 GB RAM, RTX 4070 Ti 12 GB, CUDA) is the node.
 * - Alienware (.40) is mission-only.
 * - T5500 (.15) runs the fleet-wide OmniRoute gateway.
 *
 * Sabretooth (.8) is retired: its SSD failed and nothing here may target it.
 */
export const NODE_IPV4 = '127.0.0.1';
export const ALIENWARE_IPV4 = '192.168.0.40';
export const T5500_IPV4 = '192.168.0.15';

export const OMNIROUTE_ORIGIN = `http://${NODE_IPV4}:20128`;
export const OMNIROUTE_DASHBOARD = `${OMNIROUTE_ORIGIN}/dashboard`;
export const OMNIROUTE_API = `${OMNIROUTE_ORIGIN}/v1`;
export const OMNIROUTE_MCP_STREAM = `${OMNIROUTE_ORIGIN}/api/mcp/stream`;

/** T5500 node on the LAN: the fleet-wide OmniRoute gateway, OpenAI-compatible. */
export const OMNIROUTE_T5500_ORIGIN = `http://${T5500_IPV4}:20128`;
export const OMNIROUTE_T5500_API = `${OMNIROUTE_T5500_ORIGIN}/v1`;
export const OMNIROUTE_T5500_DASHBOARD = `${OMNIROUTE_T5500_ORIGIN}/dashboard`;
