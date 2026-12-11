"use client";

import React, { useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { CheckCircle2, Loader2, Lock, Send } from "lucide-react";
import { BrandLoader } from "@/components/BrandLoader";
import FormLivePreview from "@/components/FormLivePreview";
import type { FormQuestion } from "@/components/FormQuestionsSpreadsheet";
import {
  getInvalidEmailLabels,
  getInvalidNumberRangeLabels,
  getMissingRequiredLabels,
} from "@/lib/forms/logic";

interface PublicForm {
  id: string;
  organizationId: string;
  title: string;
  description: string;
  scoringEnabled: boolean;
  layoutColumns: 1 | 2 | 3;
  pageLayouts?: Record<number, 1 | 2 | 3>;
  questions: FormQuestion[];
}

export default function PublicFormPage() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const formId = params?.id;

  const [form, setForm] = useState<PublicForm | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [authRequired, setAuthRequired] = useState<{ title?: string } | null>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [number, setNumber] = useState("");
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedResult, setSubmittedResult] = useState<{
    id: string;
    result: string;
    totalScore: number;
    maxScore: number;
  } | null>(null);

  useEffect(() => {
    const qName = searchParams.get("name");
    const qEmail = searchParams.get("email");
    const qNumber = searchParams.get("number");
    if (qName) setName(qName);
    if (qEmail) setEmail(qEmail);
    if (qNumber) setNumber(qNumber);
  }, [searchParams]);

  useEffect(() => {
    if (!formId) return;
    setLoading(true);
    fetch(`/payroll/api/forms/${formId}/public`, { cache: "no-store" })
      .then(async (res) => {
        const j = await res.json().catch(() => ({}));
        if (res.status === 401 && j.requireAuth) {
          setAuthRequired({ title: j.formTitle });
          return null;
        }
        if (!res.ok) {
          throw new Error(j.error || "Form not found");
        }
        return j;
      })
      .then((json) => {
        if (!json) return;
        setForm(json.form);
        if (json.currentUser) {
          setName((prev) => prev || json.currentUser.name || "");
          setEmail((prev) => prev || json.currentUser.email || "");
        }
      })
      .catch((err: any) => {
        setError(err.message || "Failed to load form");
      })
      .finally(() => setLoading(false));
  }, [formId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSubmitError(null);

    const missingRequired = getMissingRequiredLabels(form.questions, form.questions, answers);

    if (missingRequired.length > 0) {
      setSubmitError(
        `Please answer all required questions: ${missingRequired.join(", ")}`
      );
      return;
    }

    const invalidEmails = getInvalidEmailLabels(form.questions, form.questions, answers);
    if (invalidEmails.length > 0) {
      setSubmitError(
        `Please enter a valid email address (must contain "@" and ".") for: ${invalidEmails.join(", ")}`
      );
      return;
    }

    const invalidNumbers = getInvalidNumberRangeLabels(form.questions, form.questions, answers);
    if (invalidNumbers.length > 0) {
      setSubmitError(
        `Please enter a number within the allowed range for: ${invalidNumbers.join(", ")}`
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/payroll/api/forms/${form.id}/public`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          respondentName: name.trim(),
          respondentEmail: email.trim(),
          respondentNumber: number.trim(),
          answers,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSubmitError(json.error || "Failed to submit form");
        return;
      }
      setSubmittedResult(json.entry);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <BrandLoader
        isLoading
        message="Loading form..."
        description="Please wait a moment..."
      />
    );
  }

  if (authRequired) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-4">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 text-center space-y-4 shadow-sm">
          <Lock className="w-10 h-10 text-[#293381] dark:text-[#36B4FF] mx-auto" />
          <div className="space-y-1">
            <h1 className="text-base font-bold text-slate-900 dark:text-white">
              {authRequired.title ? `Sign in to fill ${authRequired.title}` : "Sign In Required"}
            </h1>
            <p className="text-xs text-slate-500">
              Only logged-in system users are allowed to access and submit this form.
            </p>
          </div>
          <a
            href="/payroll/login"
            className="inline-flex items-center justify-center px-5 py-2 rounded-lg bg-[#293381] hover:bg-[#1F2664] text-white text-xs font-semibold transition"
          >
            Sign In to Continue
          </a>
        </div>
      </div>
    );
  }

  if (error || !form) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-4">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 text-center space-y-2 shadow-sm">
          <h1 className="text-base font-bold text-slate-900 dark:text-white">
            Form Unavailable
          </h1>
          <p className="text-xs text-slate-500">
            {error || "This form does not exist or is currently inactive."}
          </p>
        </div>
      </div>
    );
  }

  if (submittedResult) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-4">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 text-center space-y-3 shadow-sm">
          <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
          <h1 className="text-lg font-bold text-[#293381] dark:text-white">
            Response Submitted
          </h1>
          <p className="text-xs text-slate-500">
            Thank you{name.trim() ? `, ${name.trim()}` : ""}. Your response for{" "}
            <strong>{form.title}</strong> has been recorded.
          </p>
          {form.scoringEnabled && (
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
              Score:{" "}
              <strong>
                {submittedResult.totalScore} / {submittedResult.maxScore}
              </strong>{" "}
              • Result: <strong>{submittedResult.result}</strong>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-8 px-4">
      <form
        onSubmit={handleSubmit}
        className="max-w-3xl mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm p-6 space-y-5"
      >
        <FormLivePreview
          title={form.title}
          description={form.description}
          questions={form.questions}
          columns={form.layoutColumns || 1}
          pageLayouts={form.pageLayouts}
          showLayoutSelector={false}
          answers={answers}
          onAnswerChange={(qId, val) => {
            setSubmitError(null);
            setAnswers((prev) => ({ ...prev, [qId]: val }));
          }}
          submitAction={
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#293381] hover:bg-[#1F2664] text-white text-xs font-semibold transition disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              Submit Form
            </button>
          }
        />

        {submitError && (
          <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 font-medium">
            {submitError}
          </div>
        )}
      </form>
    </div>
  );
}
