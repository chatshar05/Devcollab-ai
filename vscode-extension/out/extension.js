"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.activate = activate;
exports.deactivate = deactivate;
const vscode = __importStar(require("vscode"));
let output;
function serverUrl() {
    return (vscode.workspace.getConfiguration("devcollab")
        .get("serverUrl") || "http://localhost:5001").replace(/\/+$/, "");
}
async function login(context) {
    const email = await vscode.window.showInputBox({
        title: "DevCollab AI Login",
        prompt: "Enter your DevCollab account email",
        placeHolder: "you@example.com",
        ignoreFocusOut: true
    });
    if (!email)
        return;
    const password = await vscode.window.showInputBox({
        title: "DevCollab AI Login",
        prompt: "Enter your password",
        password: true,
        ignoreFocusOut: true
    });
    if (!password)
        return;
    try {
        const response = await fetch(`${serverUrl()}/api/auth/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password })
        });
        const data = await response.json();
        if (!response.ok || !data.token) {
            throw new Error(data.message || "Login failed");
        }
        await context.secrets.store("devcollab.jwt", data.token);
        vscode.window.showInformationMessage(`Logged in to DevCollab AI${data.user?.name ? ` as ${data.user.name}` : ""}.`);
    }
    catch (error) {
        vscode.window.showErrorMessage(`DevCollab login failed: ${String(error)}`);
    }
}
async function requestAI(context, endpoint, code, field, extra = {}) {
    const token = await context.secrets.get("devcollab.jwt");
    if (!token) {
        const choice = await vscode.window.showWarningMessage("Please log in to DevCollab AI first.", "Login");
        if (choice === "Login")
            await login(context);
        return;
    }
    if (!code.trim()) {
        vscode.window.showWarningMessage("No code or question provided.");
        return;
    }
    output.clear();
    output.show(true);
    output.appendLine("========================================");
    output.appendLine("             DEVCOLLAB AI");
    output.appendLine("========================================");
    output.appendLine(`Endpoint: ${endpoint}`);
    output.appendLine("Processing request...\n");
    try {
        const response = await fetch(`${serverUrl()}/api/ai/${endpoint}`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify({
                code,
                language: vscode.window.activeTextEditor?.document.languageId || "text",
                ...extra
            })
        });
        const data = await response.json();
        if (response.status === 401) {
            await context.secrets.delete("devcollab.jwt");
            throw new Error("Session expired. Please log in again.");
        }
        if (!response.ok || data.success === false) {
            throw new Error(String(data.message || "AI request failed"));
        }
        output.clear();
        output.appendLine(`DEVCOLLAB AI — ${endpoint.toUpperCase()}`);
        output.appendLine("========================================\n");
        output.appendLine(String(data[field] || data.answer || "No response returned."));
        output.appendLine("\n========================================");
        vscode.window.showInformationMessage("DevCollab AI completed successfully.");
    }
    catch (error) {
        output.appendLine(`\nERROR: ${String(error)}`);
        vscode.window.showErrorMessage(`DevCollab AI: ${String(error)}`);
    }
}
function getEditorCode() {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
        vscode.window.showWarningMessage("Open a file before using DevCollab AI.");
        return undefined;
    }
    const selection = editor.document.getText(editor.selection);
    return selection.trim() ? selection : editor.document.getText();
}
function activate(context) {
    output = vscode.window.createOutputChannel("DevCollab AI");
    context.subscriptions.push(output);
    context.subscriptions.push(vscode.commands.registerCommand("devcollab.login", () => login(context)), vscode.commands.registerCommand("devcollab.logout", async () => {
        await context.secrets.delete("devcollab.jwt");
        vscode.window.showInformationMessage("Logged out of DevCollab AI.");
    }), vscode.commands.registerCommand("devcollab.review", async () => {
        const code = getEditorCode();
        if (code)
            await requestAI(context, "review", code, "review");
    }), vscode.commands.registerCommand("devcollab.fix", async () => {
        const code = getEditorCode();
        if (code)
            await requestAI(context, "fix-bugs", code, "bugFix");
    }), vscode.commands.registerCommand("devcollab.explain", async () => {
        const code = getEditorCode();
        if (code)
            await requestAI(context, "explain", code, "explanation");
    }), vscode.commands.registerCommand("devcollab.tests", async () => {
        const code = getEditorCode();
        if (code)
            await requestAI(context, "generate-tests", code, "testCases");
    }), vscode.commands.registerCommand("devcollab.docs", async () => {
        const code = getEditorCode();
        if (code)
            await requestAI(context, "documentation", code, "documentation");
    }), vscode.commands.registerCommand("devcollab.refactor", async () => {
        const code = getEditorCode();
        if (code)
            await requestAI(context, "refactor", code, "refactoredCode");
    }), vscode.commands.registerCommand("devcollab.ask", async () => {
        const projectId = await vscode.window.showInputBox({
            prompt: "Enter your DevCollab project ID",
            ignoreFocusOut: true
        });
        if (!projectId)
            return;
        const repositoryId = await vscode.window.showInputBox({
            prompt: "Enter your connected repository ID",
            ignoreFocusOut: true
        });
        if (!repositoryId)
            return;
        const question = await vscode.window.showInputBox({
            prompt: "Ask a question about your indexed codebase",
            placeHolder: "Where is authentication handled?",
            ignoreFocusOut: true
        });
        if (!question)
            return;
        await requestAI(context, "ask-codebase", question, "answer", { projectId, repositoryId, question });
    }), vscode.commands.registerCommand("devcollab.server", async () => {
        const current = serverUrl();
        const url = await vscode.window.showInputBox({
            prompt: "Enter DevCollab backend URL",
            value: current,
            ignoreFocusOut: true
        });
        if (url) {
            await vscode.workspace.getConfiguration("devcollab")
                .update("serverUrl", url.replace(/\/+$/, ""), vscode.ConfigurationTarget.Global);
            vscode.window.showInformationMessage("DevCollab backend URL updated.");
        }
    }));
    vscode.window.showInformationMessage("DevCollab AI extension activated.");
}
function deactivate() { }
//# sourceMappingURL=extension.js.map