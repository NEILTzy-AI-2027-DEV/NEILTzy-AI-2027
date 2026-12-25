const SAFE_COMMANDS = new Set(["status.read", "diagnostics.read", "simulation.run"]);

export function authorizeDeviceCommand({
  command,
  device,
  principal,
  approval = null,
  now = Date.now()
} = {}) {
  if (!device?.enrolled || !device?.authenticated) return { allowed: false, reason: "device_not_trusted" };
  if (!principal?.authenticated || !principal.subject || principal.tenantId !== device.tenantId) {
    return { allowed: false, reason: "principal_not_authorized" };
  }
  if (device.emergencyStop === true || device.interlockReady !== true) {
    return { allowed: false, reason: "safety_interlock_active" };
  }
  if (SAFE_COMMANDS.has(command)) return { allowed: true, reason: "safe_read_or_simulation" };
  const approved = approval?.verified === true
    && approval?.independent === true
    && approval?.subject !== principal.subject
    && approval?.deviceId === device.id
    && approval?.command === command
    && Number.isFinite(approval?.expiresAt)
    && approval.expiresAt > now;
  if (!approved) return { allowed: false, reason: "physical_action_requires_independent_approval" };
  return { allowed: true, reason: "approved_physical_action" };
}

// This gate is only an authorization primitive. It is not a certified functional-safety
// controller, emergency-stop circuit, or substitute for hardware interlocks and HIL testing.
