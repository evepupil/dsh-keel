// cadence 客户端插件——手写免构建 bundle（react 与 client-runtime 由 shell 平台模块表提供）。
// 两个聊天节点：cadence-review（批次 review 结果）、cadence-board（/board 看板投影）。
window.__ModuleLoader__.load({
	id: "@cadence/dsh-client",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		const { createElement: h, Fragment } = require("react");

		const CSS = `
.cadence-card{border:1px solid color-mix(in srgb,currentColor 18%,transparent);border-radius:8px;padding:10px 12px;margin:6px 0;font-size:13px;line-height:1.6}
.cadence-head{display:flex;align-items:baseline;gap:8px;font-weight:600}
.cadence-badge{font-size:11px;padding:1px 7px;border-radius:99px;border:1px solid color-mix(in srgb,currentColor 30%,transparent)}
.cadence-muted{opacity:.62;font-size:12px}
.cadence-findings{margin:8px 0 0;padding:0;list-style:none;display:grid;gap:4px}
.cadence-findings li{padding:4px 8px;border-radius:6px;background:color-mix(in srgb,currentColor 6%,transparent)}
.cadence-cat{font-size:11px;opacity:.7;margin-right:6px}
.cadence-table{width:100%;border-collapse:collapse;margin-top:6px}
.cadence-table td,.cadence-table th{border:1px solid color-mix(in srgb,currentColor 15%,transparent);padding:3px 8px;text-align:left;font-size:12px}
.cadence-status{display:inline-block;min-width:52px}
.cadence-ok{color:#1a7f4e}.cadence-bad{color:#b3452f}.cadence-warn{color:#9a6b00}
`;

		function ensureStyle() {
			if (document.getElementById("cadence-client-style")) return;
			const el = document.createElement("style");
			el.id = "cadence-client-style";
			el.textContent = CSS;
			document.head.appendChild(el);
		}

		// ---- 单事件节点 Definition 工厂（cookbook：单事件业务可用 event.seq 作 Definition-local id） ----
		function singleEventDefinition(kind, eventType, toData) {
			return {
				kind,
				target: "chat",
				match: (event) => event.type === eventType ? { id: "ev-" + event.seq, role: "start" } : null,
				start: (_context, match) => toData(match.event.data),
				update: (context) => context.state,
				publication: () => "immediate",
				buildLocationData: () => null,
				buildViewNode: (context) => {
					if (context.state === undefined) return null;
					return {
						key: context.key,
						kind,
						id: context.id,
						target: "chat",
						anchorSeq: (context.start && context.start.event.seq) || (context.matches[0] && context.matches[0].event.seq) || 0,
						location: (context.start && context.start.location) || (context.matches[0] && context.matches[0].location) || { kind: "unresolved" },
						visibility: "visible",
						data: context.state,
					};
				},
			};
		}

		const VERDICT = {
			pass: { label: "通过", cls: "cadence-ok" },
			fail: { label: "未通过", cls: "cadence-bad" },
			escalated: { label: "已升级", cls: "cadence-bad" },
			decision: { label: "待用户决策", cls: "cadence-warn" },
			error: { label: "异常", cls: "cadence-warn" },
		};

		function ReviewNodeView({ node }) {
			const d = node.data;
			const meta = VERDICT[d.verdict] || { label: d.verdict, cls: "" };
			const findings = (d.findings || []).map((f, i) =>
				h("li", { key: i },
					h("span", { className: "cadence-cat" }, f.category === "decision" ? "待决策" : "确定"),
					f.file ? h("span", { className: "cadence-muted" }, f.file + " ") : null,
					f.issue,
					f.suggestion ? h("div", { className: "cadence-muted" }, "→ " + f.suggestion) : null)
			);
			return h("div", { className: "cadence-card" },
				h("div", { className: "cadence-head" },
					"cadence review",
					h("span", { className: "cadence-badge " + meta.cls }, meta.label),
					d.round ? h("span", { className: "cadence-muted" }, "第 " + d.round + " 轮") : null),
				h("div", null, d.batch || ""),
				findings.length > 0 ? h("ul", { className: "cadence-findings" }, findings) : null,
				d.summary ? h("div", { className: "cadence-muted", style: { marginTop: 6 } }, d.summary) : null,
				d.treeHash ? h("div", { className: "cadence-muted" }, "tree=" + d.treeHash + " · " + (d.at || "")) : null);
		}

		function BoardNodeView({ node }) {
			const d = node.data;
			const ms = (d.milestones || []).map((m, i) =>
				h("tr", { key: i },
					h("td", null, m.milestone),
					h("td", null, m.goal),
					h("td", { className: m.status === "已完成" ? "cadence-ok" : m.status === "进行中" ? "cadence-warn" : "cadence-muted" }, m.status)));
			const agents = (d.agents || []).map((a, i) =>
				h("li", { key: i }, a.name, " — ", a.role || "", h("span", { className: "cadence-muted" }, "  · " + (a.status || "") + " · " + (a.baseCommit || "—"))));
			const review = d.review;
			return h("div", { className: "cadence-card" },
				h("div", { className: "cadence-head" }, "cadence 看板", h("span", { className: "cadence-muted" }, d.at || "")),
				ms.length > 0
					? h("table", { className: "cadence-table" }, h("tr", null, h("th", null, "里程碑"), h("th", null, "目标"), h("th", null, "状态")), ms)
					: h("div", { className: "cadence-muted" }, d.roadmap === false ? "（无 docs/roadmap.md）" : "（无里程碑）"),
				review && review.lastPass
					? h("div", { style: { marginTop: 8 } },
						h("span", { className: "cadence-ok" }, "●"), " 最近 review 通过：", (review.lastPass.batch || "").slice(0, 50), h("span", { className: "cadence-muted" }, "（" + review.lastPass.at + "）"))
					: h("div", { style: { marginTop: 8 }, className: "cadence-muted" }, "○ 尚无 review-pass 记录"),
				d.decisions > 0
					? h("div", { style: { marginTop: 4 } },
						h("span", { className: "cadence-warn" }, "▲"), " 待决策 " + d.decisions + " 条（docs/review/待决策.md）")
					: null,
				agents.length > 0
					? h(Fragment, null, h("div", { style: { marginTop: 8, fontWeight: 600 } }, "名册"), h("ul", { className: "cadence-findings" }, agents))
					: null);
		}

		const reviewDefinition = singleEventDefinition("cadence-review", "cadence/review", (data) => data);
		const boardDefinition = singleEventDefinition("cadence-board", "cadence/board", (data) => data);

		const inject = ["conversationEvents", "slots"];

		function apply(ctx) {
			ensureStyle();
			ctx.conversationEvents.register(reviewDefinition);
			ctx.conversationEvents.register(boardDefinition);
			ctx.slots.inject("conversation.chat.node", () => ctx.slots.register({ name: "conversation.chat.node", key: "cadence-review" }, ReviewNodeView));
			ctx.slots.inject("conversation.chat.node", () => ctx.slots.register({ name: "conversation.chat.node", key: "cadence-board" }, BoardNodeView));
			console.log("[cadence] client nodes registered: cadence-review, cadence-board");
		}

		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	}
});
