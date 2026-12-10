/**
 * @file Antigravity MCP 工具全名生成与校验辅助。
 *
 * 根因：Antigravity 会把插件 MCP 工具拼接为 `mcp_<pluginName>_<serverKey>_<toolName>`，
 * 并强制校验 `/^[a-zA-Z0-9_-]{1,64}$/`（总长上限 64 字符）。旧 server key
 * `gemineko-theme-studio`（21 字符）使前缀达到 40 字符，14 个工具中 9 个全名超过
 * 64 字符（65~73）在宿主启动时被静默丢弃。缩短 server key 后需再次用本模块校验。
 */

export const MCP_TOOL_FULL_NAME_MAX_LENGTH = 64;
export const MCP_TOOL_FULL_NAME_PATTERN = /^[a-zA-Z0-9_-]{1,64}$/;

/**
 * 按宿主规则拼接工具全名。
 * @param {{ pluginName: string, serverKey: string, toolName: string }} parts
 * @returns {string}
 */
export function buildMcpToolFullName({ pluginName, serverKey, toolName }) {
  return `mcp_${pluginName}_${serverKey}_${toolName}`;
}

/**
 * 校验工具全名是否满足宿主的字符集与长度限制。
 * @param {string} fullName
 * @returns {{ ok: boolean, name: string, length: number, maxLength: number, validChars: boolean, reason: string }}
 */
export function validateMcpToolFullName(fullName) {
  const name = typeof fullName === 'string' ? fullName : String(fullName ?? '');
  const length = name.length;
  const validChars = /^[a-zA-Z0-9_-]*$/.test(name);
  const ok = MCP_TOOL_FULL_NAME_PATTERN.test(name);
  let reason = '';
  if (!ok) {
    if (length === 0) reason = 'empty';
    else if (!validChars) reason = 'invalid-characters';
    else reason = 'too-long';
  }
  return { ok, name, length, maxLength: MCP_TOOL_FULL_NAME_MAX_LENGTH, validChars, reason };
}

/**
 * 批量生成并校验某插件 / MCP server 下的全部工具全名。
 * @param {{ pluginName: string, serverKey: string, toolNames: string[] }} input
 * @returns {Array<{ toolName: string, fullName: string, ok: boolean, length: number, maxLength: number, validChars: boolean, reason: string }>}
 */
export function collectMcpToolFullNames({ pluginName, serverKey, toolNames }) {
  return (Array.isArray(toolNames) ? toolNames : []).map((toolName) => {
    const fullName = buildMcpToolFullName({ pluginName, serverKey, toolName: String(toolName) });
    return { toolName: String(toolName), fullName, ...validateMcpToolFullName(fullName) };
  });
}
