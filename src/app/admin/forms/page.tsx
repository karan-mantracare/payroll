"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Building2,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  HelpCircle,
  Loader2,
  Pencil,
  Plus,
  Send,
  X,
  XCircle,
  ArrowLeft,
  MonitorPlay,
  AlertTriangle,
} from "lucide-react";
import FormQuestionsSpreadsheet, {
  FormQuestion,
} from "@/components/FormQuestionsSpreadsheet";
import FormLivePreview from "@/components/FormLivePreview";

interface OrgForm {
  id: string;
  organizationId: string;
  title: string;
  category: string;
  description: string;
  scoringEnabled: boolean;
  passingScore: number | null;
  questions: FormQuestion[];
  connectedOrgIds: string[];
  status: "ACTIVE" | "INACTIVE";
  createdAt: number;
  updatedAt: number;
  entryCount?: number;
}

interface FormEntry {
  id: string;
  formId: string;
  organizationId: string;
  respondentName: string;
  respondentEmail: string;
  answers: Record<string, string | string[]>;
  totalScore: number;
  maxScore: number;
  result: "PASS" | "FAIL" | "SUBMITTED";
  submittedAt: number;
}

interface OrganizationItem {
  id: string;
  name: string;
}

function makeId(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

export default function AdminFormsPage() {
  const [forms, setForms] = useState<OrgForm[]>([]);
  const [organizations, setOrganizations] = useState<OrganizationItem[]>([]);
  const [selectedOrgFilter, setSelectedOrgFilter] = useState<string>("ALL");
  const [loading, setLoading] = useState(true);

  // Create / Edit Form Right Drawer (50-60% width)
  const [showFormModal, setShowFormModal] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"builder" | "preview">("builder");
  const [editingFormId, setEditingFormId] = useState<string | null>(null);
  const [formTitle, setFormTitle] = useState("");
  const [formCategory, setFormCategory] = useState("CORPORATE");
  const [formOrgId, setFormOrgId] = useState("org_mc_global");
  const [formDescription, setFormDescription] = useState("");
  const [scoringEnabled, setScoringEnabled] = useState(false);
  const [passFailEnabled, setPassFailEnabled] = useState(false);
  const [passingScore, setPassingScore] = useState<number>(0);
  const [questions, setQuestions] = useState<FormQuestion[]>([]);
  const [savingForm, setSavingForm] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Copy Form Modal
  const [copySourceForm, setCopySourceForm] = useState<OrgForm | null>(null);
  const [copyMode, setCopyMode] = useState<"duplicate" | "org">("duplicate");
  const [copyTargetOrgId, setCopyTargetOrgId] = useState<string>("");
  const [copying, setCopying] = useState(false);

  // Entries View State
  const [activeEntriesForm, setActiveEntriesForm] = useState<OrgForm | null>(null);
  const [entries, setEntries] = useState<FormEntry[]>([]);
  const [loadingEntries, setLoadingEntries] = useState(false);

  // Specific Entry Detail Modal
  const [selectedEntry, setSelectedEntry] = useState<FormEntry | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);

  // Fill / Submit Form Modal
  const [fillForm, setFillForm] = useState<OrgForm | null>(null);
  const [fillName, setFillName] = useState("");
  const [fillEmail, setFillEmail] = useState("");
  const [fillAnswers, setFillAnswers] = useState<Record<string, string | string[]>>({});
  const [submittingEntry, setSubmittingEntry] = useState(false);
  const [fillError, setFillError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const orgParam = selectedOrgFilter !== "ALL" ? `?organizationId=${selectedOrgFilter}` : "";
      const [formsRes, orgsRes] = await Promise.all([
        fetch(`/payroll/api/forms${orgParam}`, { cache: "no-store" }),
        fetch("/payroll/api/organizations", { cache: "no-store" }),
      ]);
      if (formsRes.ok) {
        const fData = await formsRes.json();
        setForms(Array.isArray(fData.forms) ? fData.forms : []);
      }
      if (orgsRes.ok) {
        const oData = await orgsRes.json();
        const orgList = Array.isArray(oData.organizations) ? oData.organizations : [];
        setOrganizations(orgList);
        if (orgList.length > 0 && !formOrgId) {
          setFormOrgId(orgList[0].id);
        }
      }
    } catch {
      // handled silently
    } finally {
      setLoading(false);
    }
  }, [selectedOrgFilter, formOrgId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const orgNameMap = useMemo(
    () => new Map(organizations.map((o) => [o.id, o.name])),
    [organizations]
  );

  const totalEntriesCount = useMemo(
    () => forms.reduce((sum, f) => sum + (f.entryCount ?? 0), 0),
    [forms]
  );

  // Total of all numbers mentioned in Option Score across all questions
  const totalOptionScoreSum = useMemo(() => {
    return questions
      .filter(
        (q) =>
          q.type !== "PAGE_BREAK" &&
          q.type !== "TEXT" &&
          q.type !== "NUMBER" &&
          q.type !== "DATE"
      )
      .reduce(
        (sum, q) =>
          sum +
          (q.options || []).reduce((s, o) => s + (Number(o.score) || 0), 0),
        0
      );
  }, [questions]);

  const validQuestionsCount = useMemo(
    () =>
      questions.filter((q) => q.type !== "PAGE_BREAK" && q.text.trim().length > 0)
        .length,
    [questions]
  );

  const hasBlankOptionScoreError = useMemo(() => {
    if (!scoringEnabled) return false;
    return questions.some(
      (q) =>
        q.type !== "PAGE_BREAK" &&
        q.type !== "TEXT" &&
        q.type !== "NUMBER" &&
        q.type !== "DATE" &&
        (q.options || []).some(
          (o) => !o.label.trim() && Number(o.score || 0) !== 0
        )
    );
  }, [questions, scoringEnabled]);

  const disabledReasons = useMemo(() => {
    const reasons: string[] = [];
    if (!formTitle.trim()) reasons.push("Enter a Form Title");
    if (validQuestionsCount === 0) reasons.push("Add at least one question");
    if (hasBlankOptionScoreError) {
      reasons.push("Fix blank option(s) that have a score");
    }
    return reasons;
  }, [formTitle, validQuestionsCount, hasBlankOptionScoreError]);

  const isFormInvalid = disabledReasons.length > 0;

  const openCreateModal = () => {
    setEditingFormId(null);
    setDrawerMode("builder");
    setFormTitle("");
    setFormCategory("CORPORATE");
    setFormOrgId(
      selectedOrgFilter !== "ALL"
        ? selectedOrgFilter
        : organizations[0]?.id || "org_mc_global"
    );
    setFormDescription("");
    setScoringEnabled(false);
    setPassFailEnabled(false);
    setPassingScore(0);
    setQuestions([
      {
        id: makeId("q"),
        sortOrder: 1,
        text: "",
        type: "SINGLE_CHOICE",
        options: [
          { id: makeId("opt"), label: "", score: 0 },
          { id: makeId("opt"), label: "", score: 0 },
        ],
      },
    ]);
    setFormError(null);
    setShowFormModal(true);
  };

  const openEditModal = (f: OrgForm) => {
    setEditingFormId(f.id);
    setDrawerMode("builder");
    setFormTitle(f.title);
    setFormCategory(f.category);
    setFormOrgId(f.organizationId);
    setFormDescription(f.description);
    setScoringEnabled(f.scoringEnabled);
    setPassFailEnabled(f.scoringEnabled && f.passingScore !== null && f.passingScore !== undefined);
    setPassingScore(f.passingScore ?? 0);
    setQuestions(
      JSON.parse(JSON.stringify(f.questions || [])).map((q: FormQuestion, idx: number) => ({
        ...q,
        sortOrder: q.sortOrder ?? idx + 1,
      }))
    );
    setFormError(null);
    setShowFormModal(true);
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingForm(true);
    setFormError(null);

    try {
      if (scoringEnabled) {
        for (let i = 0; i < questions.length; i++) {
          const q = questions[i];
          if (
            q.type === "PAGE_BREAK" ||
            q.type === "TEXT" ||
            q.type === "NUMBER" ||
            q.type === "DATE"
          ) {
            continue;
          }
          const badOptIdx = (q.options || []).findIndex(
            (o) => !o.label.trim() && Number(o.score || 0) !== 0
          );
          if (badOptIdx !== -1) {
            throw new Error(
              `Row ${i + 1} (Option ${badOptIdx + 1}): Score cannot be set on a blank option. Clear the score to 0 or enter option text.`
            );
          }
        }
      }

      const clampedPass = Math.min(Math.max(0, Number(passingScore) || 0), totalOptionScoreSum);
      const payload = {
        title: formTitle.trim(),
        category: formCategory.trim() || "CORPORATE",
        organizationId: formOrgId,
        description: formDescription.trim(),
        scoringEnabled,
        passingScore: scoringEnabled && passFailEnabled ? clampedPass : null,
        questions,
      };

      const url = editingFormId
        ? `/payroll/api/forms/${editingFormId}`
        : "/payroll/api/forms";
      const method = editingFormId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to save form");
      }

      if (json.form?.id) {
        setEditingFormId(json.form.id);
      }
      await loadData();
      // Show Live Preview right after adding/saving the form
      setDrawerMode("preview");
    } catch (err: any) {
      setFormError(err.message);
    } finally {
      setSavingForm(false);
    }
  };

  const handleCopyForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!copySourceForm) return;
    const targetOrgId =
      copyMode === "duplicate" ? copySourceForm.organizationId : copyTargetOrgId;
    if (!targetOrgId) return;
    setCopying(true);
    try {
      const res = await fetch(`/payroll/api/forms/${copySourceForm.id}/copy`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetOrganizationId: targetOrgId }),
      });
      if (res.ok) {
        setCopySourceForm(null);
        setCopyTargetOrgId("");
        await loadData();
      }
    } finally {
      setCopying(false);
    }
  };

  const openEntriesView = async (f: OrgForm) => {
    setActiveEntriesForm(f);
    setSelectedEntry(null);
    setLoadingEntries(true);
    try {
      const res = await fetch(`/payroll/api/forms/${f.id}/entries`, { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setEntries(Array.isArray(json.entries) ? json.entries : []);
      }
    } finally {
      setLoadingEntries(false);
    }
  };

  const handleDownloadPersonalPdf = async (formId: string, entryId: string, name: string) => {
    setExportingPdf(true);
    try {
      const res = await fetch(`/payroll/api/forms/${formId}/entries/${entryId}/pdf`, {
        method: "POST",
      });
      if (!res.ok) return;
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "result"}-result.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExportingPdf(false);
    }
  };

  const handleSubmitEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fillForm) return;
    setFillError(null);

    const missingRequired = fillForm.questions.filter((q) => {
      if (q.type === "PAGE_BREAK" || !q.required) return false;
      const ans = fillAnswers[q.id];
      if (Array.isArray(ans)) return ans.length === 0;
      return String(ans ?? "").trim().length === 0;
    });

    if (missingRequired.length > 0) {
      setFillError(
        `Please answer all required questions: ${missingRequired
          .map((q) => q.text || "Untitled Question")
          .join(", ")}`
      );
      return;
    }

    setSubmittingEntry(true);
    try {
      const res = await fetch(`/payroll/api/forms/${fillForm.id}/entries`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          respondentName: fillName.trim(),
          respondentEmail: fillEmail.trim(),
          answers: fillAnswers,
          organizationId: fillForm.organizationId,
        }),
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        setFillError(errJson.details || errJson.error || "Failed to submit entry");
        return;
      }
      const json = await res.json();
      const savedForm = fillForm;
      setFillForm(null);
      setFillName("");
      setFillEmail("");
      setFillAnswers({});
      await loadData();
      if (json.entry) {
        setActiveEntriesForm(savedForm);
        await openEntriesView(savedForm);
        setSelectedEntry(json.entry);
      }
    } finally {
      setSubmittingEntry(false);
    }
  };

  // Helper to evaluate a single question for Entry Detail View
  const evaluateQuestionDisplay = (q: FormQuestion, entry: FormEntry, form: OrgForm) => {
    const rawAns = entry.answers[q.id];
    let userAnswerText = "Not answered";
    let isCorrect = false;
    let correctAnswerText = "";

    if (q.type === "TEXT" || q.type === "NUMBER" || q.type === "DATE") {
      userAnswerText = String(rawAns || "Not answered");
    } else if (q.type === "SINGLE_CHOICE") {
      const selectedOpt = q.options.find((o) => o.id === rawAns);
      userAnswerText = selectedOpt ? selectedOpt.label : "Not answered";
      const maxScore = q.options.reduce((m, o) => Math.max(m, Number(o.score || 0)), 0);
      const correctOpts = q.options.filter((o) => Number(o.score || 0) === maxScore && maxScore > 0);
      correctAnswerText = correctOpts.map((o) => o.label).join(", ");
      isCorrect =
        form.scoringEnabled &&
        Boolean(selectedOpt && Number(selectedOpt.score || 0) === maxScore && maxScore > 0);
    } else if (q.type === "MULTIPLE_CHOICE") {
      const selectedIds = Array.isArray(rawAns) ? rawAns : [];
      const selectedOpts = q.options.filter((o) => selectedIds.includes(o.id));
      userAnswerText =
        selectedOpts.length > 0 ? selectedOpts.map((o) => o.label).join(", ") : "Not answered";
      const correctOpts = q.options.filter((o) => Number(o.score || 0) > 0);
      correctAnswerText = correctOpts.map((o) => o.label).join(", ");
      isCorrect =
        form.scoringEnabled &&
        correctOpts.length > 0 &&
        selectedOpts.length === correctOpts.length &&
        correctOpts.every((co) => selectedIds.includes(co.id));
    }

    return { userAnswerText, isCorrect, correctAnswerText };
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#293381] dark:text-white tracking-tight flex items-center gap-2">
            <FileText className="w-6 h-6 text-[#36B4FF]" />
            Organization Forms &amp; Assessments
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Create corporate forms, configure option-level scoring with pass/fail criteria, copy across organizations, and export results.
          </p>
        </div>

        <div className="flex items-center gap-3 self-start sm:self-auto">
          <select
            value={selectedOrgFilter}
            onChange={(e) => setSelectedOrgFilter(e.target.value)}
            className="px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#36B4FF]"
          >
            <option value="ALL">All Organizations</option>
            {organizations.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#293381] hover:bg-[#1F2664] text-white font-medium text-sm transition shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Create Form
          </button>
        </div>
      </div>

      {/* Dashboard Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
          <span className="text-xs text-slate-500 dark:text-slate-400">Total Created Forms</span>
          <div className="text-2xl font-bold text-[#293381] dark:text-white mt-1">
            {forms.length}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
          <span className="text-xs text-slate-500 dark:text-slate-400">Total Entries Submitted</span>
          <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
            {totalEntriesCount}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
          <span className="text-xs text-slate-500 dark:text-slate-400">Scored Assessments</span>
          <div className="text-2xl font-bold text-[#36B4FF] mt-1">
            {forms.filter((f) => f.scoringEnabled).length}
          </div>
        </div>
      </div>

      {/* Entries View OR Forms List */}
      {activeEntriesForm ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm overflow-hidden">
          <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setActiveEntriesForm(null);
                  setSelectedEntry(null);
                }}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div>
                <h2 className="text-base font-bold text-[#293381] dark:text-white">
                  {activeEntriesForm.title} — Entries ({entries.length})
                </h2>
                <p className="text-xs text-slate-500">
                  {activeEntriesForm.scoringEnabled
                    ? `Scoring Enabled · Passing Criteria: >= ${activeEntriesForm.passingScore ?? 0}`
                    : "Unscored Form"}
                </p>
              </div>
            </div>

            <a
              href={`/payroll/api/forms/${activeEntriesForm.id}/entries/export`}
              download
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition shadow-sm self-start sm:self-auto"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Export Entries (Excel)
            </a>
          </div>

          {loadingEntries ? (
            <div className="p-12 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading entries...
            </div>
          ) : entries.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-400">
              No entries submitted for this form yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Respondent</th>
                    <th className="py-3 px-4">Email</th>
                    <th className="py-3 px-4">Score</th>
                    <th className="py-3 px-4">Result</th>
                    <th className="py-3 px-4">Submitted On</th>
                    <th className="py-3 px-4 text-right">View Entry</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {entries.map((entry) => (
                    <tr key={entry.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                        {entry.respondentName}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                        {entry.respondentEmail}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-[#293381] dark:text-[#36B4FF]">
                        {activeEntriesForm.scoringEnabled
                          ? `${entry.totalScore} / ${entry.maxScore}`
                          : "N/A"}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                            entry.result === "PASS"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800"
                              : entry.result === "FAIL"
                              ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800"
                              : "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800"
                          }`}
                        >
                          {entry.result}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-500">
                        {new Date(entry.submittedAt).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedEntry(entry)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EBF7FF] hover:bg-[#D6EEFF] text-[#293381] dark:bg-[#36B4FF]/15 dark:text-[#36B4FF] text-[11px] font-semibold transition"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#1E293B] dark:bg-slate-950 text-[11px] font-bold uppercase tracking-wider">
                  <th className="py-3 px-4 text-slate-100">Form Title</th>
                  <th className="py-3 px-4 text-slate-100">Organization</th>
                  <th className="py-3 px-4 text-slate-100">Category</th>
                  <th className="py-3 px-4 text-slate-100">Scoring / Criteria</th>
                  <th className="py-3 px-4 text-slate-100">Entries</th>
                  <th className="py-3 px-4 text-slate-100">Status</th>
                  <th className="py-3 px-4 text-right text-slate-100">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
                      <Loader2 className="w-4 h-4 animate-spin inline mr-2" />
                      Loading forms...
                    </td>
                  </tr>
                ) : forms.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
                      No forms created yet. Click &quot;Create Form&quot; to get started.
                    </td>
                  </tr>
                ) : (
                  forms.map((f) => (
                    <tr key={f.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-[#293381] dark:text-white">{f.title}</div>
                        <div className="text-[11px] text-slate-400 truncate max-w-xs">
                          {f.questions.length} {f.questions.length === 1 ? "question" : "questions"}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">
                        {orgNameMap.get(f.organizationId) || f.organizationId}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono text-[10px] font-bold">
                          {f.category}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        {f.scoringEnabled ? (
                          <span className="px-2 py-0.5 rounded bg-indigo-50 text-[#293381] dark:bg-indigo-950/40 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-[10px] font-bold">
                            Pass &ge; {f.passingScore ?? 0}
                          </span>
                        ) : (
                          <span className="text-slate-400">No Scoring</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <button
                          type="button"
                          onClick={() => void openEntriesView(f)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EBF7FF] text-[#293381] dark:bg-[#36B4FF]/15 dark:text-[#36B4FF] font-bold text-[11px] hover:underline"
                        >
                          {f.entryCount ?? 0} {(f.entryCount ?? 0) === 1 ? "Entry" : "Entries"}
                        </button>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px] font-bold">
                          {f.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void openEntriesView(f)}
                            title="View Entries"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-[#293381] hover:bg-[#EBF7FF] dark:text-slate-400 dark:hover:text-[#36B4FF] dark:hover:bg-slate-800 transition"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(f)}
                            title="Edit Form"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-[#293381] hover:bg-[#EBF7FF] dark:text-slate-400 dark:hover:text-[#36B4FF] dark:hover:bg-slate-800 transition"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setCopySourceForm(f);
                              setCopyMode("duplicate");
                              setCopyTargetOrgId(
                                organizations.find((o) => o.id !== f.organizationId)?.id ||
                                  organizations[0]?.id ||
                                  ""
                              );
                            }}
                            title="Duplicate or Copy to Org"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-[#293381] hover:bg-[#EBF7FF] dark:text-slate-400 dark:hover:text-[#36B4FF] dark:hover:bg-slate-800 transition"
                          >
                            <Copy className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setFillForm(f);
                              setFillAnswers({});
                              setFillError(null);
                            }}
                            title="Submit Entry"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 dark:text-slate-400 dark:hover:text-emerald-400 dark:hover:bg-slate-800 transition"
                          >
                            <Send className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create / Edit Form Right Side Drawer (50-60% width, scrollable X & Y) */}
      {showFormModal && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setShowFormModal(false)}
          />
          <div className="relative z-10 w-full md:w-[60%] h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 flex flex-col shadow-2xl animate-in slide-in-from-right duration-200">
            {/* Drawer Header */}
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-900">
              <div className="flex items-center gap-4">
                <h2 className="text-base font-bold text-[#293381] dark:text-white">
                  {editingFormId ? "Edit Form" : "Create New Form"}
                </h2>
                <div className="inline-flex rounded-lg bg-slate-200/70 dark:bg-slate-800 p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setDrawerMode("builder")}
                    className={`px-3 py-1 rounded-md font-semibold transition ${
                      drawerMode === "builder"
                        ? "bg-white dark:bg-slate-900 text-[#293381] dark:text-[#36B4FF] shadow-xs"
                        : "text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    Builder
                  </button>
                  <button
                    type="button"
                    disabled={isFormInvalid}
                    title={isFormInvalid ? disabledReasons.join(" • ") : undefined}
                    onClick={() => setDrawerMode("preview")}
                    className={`inline-flex items-center gap-1 px-3 py-1 rounded-md font-semibold transition disabled:opacity-40 disabled:cursor-not-allowed ${
                      drawerMode === "preview"
                        ? "bg-white dark:bg-slate-900 text-[#293381] dark:text-[#36B4FF] shadow-xs"
                        : "text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    <MonitorPlay className="w-3.5 h-3.5" />
                    Preview
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowFormModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {drawerMode === "preview" ? (
              <div className="flex-1 overflow-auto p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    Live Form Preview (with Page Breaks &amp; Progress Bar)
                  </span>
                  <button
                    type="button"
                    onClick={() => setDrawerMode("builder")}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold"
                  >
                    Back to Builder
                  </button>
                </div>
                <FormLivePreview
                  title={formTitle}
                  description={formDescription}
                  questions={questions}
                  readOnlyPreview
                />
              </div>
            ) : (
              <form onSubmit={handleSaveForm} className="flex-1 overflow-auto p-6 space-y-5">
                {formError && (
                  <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                    {formError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Form Title *
                    </label>
                    <input
                      type="text"
                      required
                      value={formTitle}
                      onChange={(e) => setFormTitle(e.target.value)}
                      placeholder="e.g. Q4 Compliance Assessment"
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Category
                    </label>
                    <input
                      type="text"
                      value={formCategory}
                      onChange={(e) => setFormCategory(e.target.value)}
                      placeholder="CORPORATE"
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono uppercase text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Organization
                    </label>
                    <select
                      value={formOrgId}
                      onChange={(e) => setFormOrgId(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white"
                    >
                      {organizations.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Description
                    </label>
                    <input
                      type="text"
                      value={formDescription}
                      onChange={(e) => setFormDescription(e.target.value)}
                      placeholder="Optional short description..."
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                {/* Scoring & Pass/Fail Criteria */}
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-2">
                      <input
                        id="scoring-toggle"
                        type="checkbox"
                        checked={scoringEnabled}
                        onChange={(e) => setScoringEnabled(e.target.checked)}
                        className="rounded text-[#293381] focus:ring-[#36B4FF] cursor-pointer"
                      />
                      <label
                        htmlFor="scoring-toggle"
                        className="text-xs font-bold text-slate-800 dark:text-slate-200 cursor-pointer"
                      >
                        Enable Scoring
                      </label>
                      <div className="relative group inline-flex items-center">
                        <HelpCircle className="w-4 h-4 text-[#36B4FF] cursor-help" />
                        <div
                          style={{ backgroundColor: "#0F172A", color: "#FFFFFF" }}
                          className="hidden group-hover:block absolute left-6 top-0 z-50 w-72 p-2.5 rounded-lg text-[11px] shadow-xl leading-relaxed border border-slate-700 whitespace-normal"
                        >
                          If you want one correct and wrong answer, set scoring on those options which are correct.
                        </div>
                      </div>
                    </div>

                    {scoringEnabled && (
                      <span className="text-[11px] font-mono font-bold text-[#293381] dark:text-[#36B4FF]">
                        Total Option Score Sum: {totalOptionScoreSum}
                      </span>
                    )}
                  </div>

                  {scoringEnabled && (
                    <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={passFailEnabled}
                          onChange={(e) => setPassFailEnabled(e.target.checked)}
                          className="rounded text-[#293381] focus:ring-[#36B4FF]"
                        />
                        <span>Do you want to mark Pass or Fail?</span>
                      </label>

                      {passFailEnabled && (
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-slate-600 dark:text-slate-300">
                            Passing Score (0 – {totalOptionScoreSum}):
                          </span>
                          <input
                            type="number"
                            min={0}
                            max={totalOptionScoreSum}
                            value={passingScore}
                            onChange={(e) => {
                              const num = Number(e.target.value);
                              if (isNaN(num)) return;
                              setPassingScore(Math.min(Math.max(0, num), totalOptionScoreSum));
                            }}
                            className="w-24 px-2.5 py-1 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono font-bold text-slate-900 dark:text-white"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Handsontable-Style Questions & Options Spreadsheet */}
                <FormQuestionsSpreadsheet
                  questions={questions}
                  onChange={setQuestions}
                  scoringEnabled={scoringEnabled}
                />

                <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                  <div className="min-w-0">
                    {isFormInvalid && (
                      <p className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 px-2.5 py-1.5 rounded-lg">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>{disabledReasons.join(" • ")}</span>
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-3 ml-auto">
                    <button
                      type="button"
                      onClick={() => setShowFormModal(false)}
                      className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={savingForm || isFormInvalid}
                      title={isFormInvalid ? disabledReasons.join(" • ") : undefined}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#293381] hover:bg-[#1F2664] text-white text-xs font-semibold transition disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      {savingForm && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      {editingFormId ? "Save & Preview" : "Create & Preview"}
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Duplicate / Copy Form Modal */}
      {copySourceForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#293381] dark:text-white flex items-center gap-2">
                <Copy className="w-4 h-4 text-[#36B4FF]" />
                Copy Form
              </h3>
              <button type="button" onClick={() => setCopySourceForm(null)}>
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Choose how you want to copy <strong>{copySourceForm.title}</strong> (including questions and scoring):
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setCopyMode("duplicate")}
                className={`flex flex-col items-start gap-1 p-3 rounded-xl border text-left transition ${
                  copyMode === "duplicate"
                    ? "border-[#293381] bg-[#EBF7FF]/60 dark:border-[#36B4FF] dark:bg-slate-800/80"
                    : "border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600"
                }`}
              >
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#293381] dark:text-white">
                  <Copy className="w-3.5 h-3.5 text-[#36B4FF]" />
                  Duplicate
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Same organization
                </span>
              </button>
              <button
                type="button"
                onClick={() => setCopyMode("org")}
                className={`flex flex-col items-start gap-1 p-3 rounded-xl border text-left transition ${
                  copyMode === "org"
                    ? "border-[#293381] bg-[#EBF7FF]/60 dark:border-[#36B4FF] dark:bg-slate-800/80"
                    : "border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600"
                }`}
              >
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#293381] dark:text-white">
                  <Building2 className="w-3.5 h-3.5 text-[#36B4FF]" />
                  Copy to Org
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Another organization
                </span>
              </button>
            </div>
            <form onSubmit={handleCopyForm} className="space-y-4">
              {copyMode === "duplicate" ? (
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300">
                  Creates <strong>{copySourceForm.title} (Copy)</strong> in{" "}
                  <strong>
                    {organizations.find((o) => o.id === copySourceForm.organizationId)?.name ||
                      copySourceForm.organizationId}
                  </strong>.
                </div>
              ) : (
                <select
                  required
                  value={copyTargetOrgId}
                  onChange={(e) => setCopyTargetOrgId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm"
                >
                  {organizations.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </select>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCopySourceForm(null)}
                  className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={copying}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#293381] text-white text-xs font-semibold disabled:opacity-50"
                >
                  {copying && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {copyMode === "duplicate" ? "Duplicate Form" : "Copy to Org"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Specific Entry Detail Modal */}
      {selectedEntry && activeEntriesForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Top Score & Result Banner */}
            <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50/70 dark:bg-slate-900">
              <div>
                <h2 className="text-base font-bold text-[#293381] dark:text-white">
                  {selectedEntry.respondentName}
                </h2>
                <p className="text-xs text-slate-500">
                  {selectedEntry.respondentEmail} · {activeEntriesForm.title}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <div className="text-right">
                  {activeEntriesForm.scoringEnabled && (
                    <div className="text-lg font-extrabold text-[#293381] dark:text-white font-mono">
                      Score: {selectedEntry.totalScore} / {selectedEntry.maxScore}
                    </div>
                  )}
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                      selectedEntry.result === "PASS"
                        ? "bg-emerald-100 text-emerald-800 border-emerald-300"
                        : selectedEntry.result === "FAIL"
                        ? "bg-rose-100 text-rose-800 border-rose-300"
                        : "bg-sky-100 text-sky-800 border-sky-300"
                    }`}
                  >
                    {selectedEntry.result === "PASS" ? (
                      <CheckCircle2 className="w-3 h-3" />
                    ) : selectedEntry.result === "FAIL" ? (
                      <XCircle className="w-3 h-3" />
                    ) : null}
                    Result: {selectedEntry.result}
                  </span>
                </div>

                <button
                  type="button"
                  disabled={exportingPdf}
                  onClick={() =>
                    void handleDownloadPersonalPdf(
                      activeEntriesForm.id,
                      selectedEntry.id,
                      selectedEntry.respondentName
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#293381] hover:bg-[#1F2664] text-white text-xs font-semibold transition shadow-sm"
                >
                  {exportingPdf ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  Export PDF
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedEntry(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Question-by-Question Breakdown */}
            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {activeEntriesForm.questions
                .filter((q) => q.type !== "PAGE_BREAK")
                .map((q, idx) => {
                const { userAnswerText, isCorrect, correctAnswerText } =
                  evaluateQuestionDisplay(q, selectedEntry, activeEntriesForm);
                const scoredChoice =
                  activeEntriesForm.scoringEnabled &&
                  q.type !== "TEXT" &&
                  q.type !== "NUMBER" &&
                  q.type !== "DATE";

                return (
                  <div
                    key={q.id}
                    className={`p-4 rounded-xl border transition ${
                      !scoredChoice
                        ? "bg-slate-50 border-slate-200 dark:bg-slate-800/40 dark:border-slate-800"
                        : isCorrect
                        ? "bg-emerald-50 border-emerald-200 dark:bg-emerald-950/30 dark:border-emerald-800"
                        : "bg-rose-50 border-rose-200 dark:bg-rose-950/30 dark:border-rose-800"
                    }`}
                  >
                    <div className="text-xs font-bold text-slate-900 dark:text-white mb-1">
                      Q{idx + 1}. {q.text}
                    </div>
                    <div className="text-xs text-slate-700 dark:text-slate-300">
                      <span className="font-semibold">Selected Answer:</span> {userAnswerText}
                    </div>
                    {scoredChoice && !isCorrect && correctAnswerText && (
                      <div className="mt-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                        Correct Answer: {correctAnswerText}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Fill / Submit Entry Modal */}
      {fillForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-base font-bold text-[#293381] dark:text-white">
                Submit Entry — {fillForm.title}
              </h2>
              <button type="button" onClick={() => setFillForm(null)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleSubmitEntry} className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Respondent Name *</label>
                  <input
                    type="text"
                    required
                    value={fillName}
                    onChange={(e) => setFillName(e.target.value)}
                    placeholder="e.g. Rohan Employee"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Respondent Email *</label>
                  <input
                    type="email"
                    required
                    value={fillEmail}
                    onChange={(e) => setFillEmail(e.target.value)}
                    placeholder="rohan@mantracare.com"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs"
                  />
                </div>
              </div>

              <FormLivePreview
                title={fillForm.title}
                description={fillForm.description}
                questions={fillForm.questions}
                answers={fillAnswers}
                onAnswerChange={(qId, val) => {
                  setFillError(null);
                  setFillAnswers((prev) => ({ ...prev, [qId]: val }));
                }}
              />

              {fillError && (
                <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 font-medium">
                  {fillError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setFillForm(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingEntry}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#293381] text-white text-xs font-semibold"
                >
                  {submittingEntry && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Submit Entry
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
