const form = document.querySelector("#trip-form");
const requestField = document.querySelector("#trip-request");
const submitButton = document.querySelector("#submit-button");
const requestStatus = document.querySelector("#request-status");
const statusMessage = document.querySelector("#status-message");
const errorPanel = document.querySelector("#error-panel");
const errorMessage = errorPanel.querySelector("p");
const folio = document.querySelector("#trip-folio");
const answerContent = document.querySelector("#answer-content");
const emptyAnswerNote = document.querySelector("#empty-answer-note");
const actionFeedback = document.querySelector("#action-feedback");
const menuToggle = document.querySelector(".menu-toggle");
const primaryNavigation = document.querySelector("#primary-navigation");

const supportingFields = [
  { key: "flight_results", detailId: "flight-detail", contentId: "flight-content" },
  { key: "hotel_results", detailId: "hotel-detail", contentId: "hotel-content" },
  { key: "itinerary", detailId: "itinerary-detail", contentId: "itinerary-content" },
];

let isPending = false;
let currentPlan = null;
let threadId = readThreadId();

function readThreadId() {
  try {
    return sessionStorage.getItem("odyssey-thread-id");
  } catch {
    return null;
  }
}

function setThreadId(value) {
  if (typeof value !== "string" || value.trim() === "") return;
  threadId = value;
  try {
    sessionStorage.setItem("odyssey-thread-id", value);
  } catch {
    // The conversation can still continue for this page session.
  }
}

function setMenuOpen(open) {
  menuToggle.setAttribute("aria-expanded", String(open));
  menuToggle.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
  primaryNavigation.classList.toggle("is-open", open);
}

menuToggle.addEventListener("click", () => {
  setMenuOpen(menuToggle.getAttribute("aria-expanded") !== "true");
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && menuToggle.getAttribute("aria-expanded") === "true") {
    setMenuOpen(false);
    menuToggle.focus();
  }
});

primaryNavigation.addEventListener("click", (event) => {
  if (event.target.closest("a")) setMenuOpen(false);
});

document.querySelectorAll("[data-new-trip]").forEach((button) => {
  button.addEventListener("click", () => {
    resetTrip();
    document.querySelector("#planner").scrollIntoView({ behavior: "smooth" });
    requestField.focus({ preventScroll: true });
  });
});

document.querySelectorAll("[data-prompt]").forEach((button) => {
  button.addEventListener("click", () => {
    requestField.value = button.dataset.prompt;
    updateSubmitState();
    requestField.focus();
  });
});

requestField.addEventListener("input", updateSubmitState);

function updateSubmitState() {
  submitButton.disabled = isPending || requestField.value.trim().length === 0;
}

function setPending(pending) {
  isPending = pending;
  requestField.disabled = pending;
  document.querySelectorAll(".example-chip").forEach((button) => {
    button.disabled = pending;
  });
  submitButton.setAttribute("aria-label", pending ? "Creating your plan" : "Create your plan");
  requestStatus.hidden = !pending;
  statusMessage.textContent = pending ? "Putting your plan together. This may take a little while." : "";
  document.querySelector(".planner-section").setAttribute("aria-busy", String(pending));
  updateSubmitState();
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  await submitRequest();
});

document.querySelector("#retry-button").addEventListener("click", async () => {
  await submitRequest();
});

async function submitRequest() {
  const message = requestField.value.trim();
  if (isPending || !message) {
    updateSubmitState();
    return;
  }

  errorPanel.hidden = true;
  folio.hidden = true;
  actionFeedback.textContent = "";
  setPending(true);

  try {
    const response = await fetch("/api/travel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, thread_id: threadId || null }),
    });

    let payload;
    try {
      payload = await response.json();
    } catch {
      throw new Error("The response was not valid JSON.");
    }

    if (!response.ok || !payload || payload.success !== true) {
      const apiError = payload && typeof payload.error === "string"
        ? payload.error.trim()
        : "";
      throw new Error(apiError || `The request failed (${response.status}).`);
    }

    const plan = {
      answer: asString(payload.answer),
      flight_results: asString(payload.flight_results),
      hotel_results: asString(payload.hotel_results),
      itinerary: asString(payload.itinerary),
    };

    if (typeof payload.thread_id === "string") setThreadId(payload.thread_id);

    if (!Object.values(plan).some((value) => value.trim() !== "")) {
      throw new Error("The response did not contain a travel plan.");
    }

    currentPlan = plan;
    renderPlan(plan);
    folio.hidden = false;
    folio.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (error) {
    errorMessage.textContent = error instanceof Error && error.message
      ? error.message
      : "We couldn’t complete that plan. Check your connection and try again.";
    errorPanel.hidden = false;
  } finally {
    setPending(false);
  }
}

function asString(value) {
  return typeof value === "string" ? value : "";
}

function renderPlan(plan) {
  answerContent.replaceChildren();
  renderFormattedText(answerContent, plan.answer);
  emptyAnswerNote.hidden = plan.answer.trim() !== "";

  supportingFields.forEach(({ key, detailId, contentId }) => {
    const detail = document.getElementById(detailId);
    const content = document.getElementById(contentId);
    content.replaceChildren();
    const value = plan[key];
    detail.hidden = value.trim() === "";
    detail.open = false;
    if (value.trim() !== "") renderFormattedText(content, value);
  });
}

function appendInline(parent, text) {
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^)\s]+\)|https?:\/\/[^\s<]+)/g;
  let start = 0;

  for (const match of text.matchAll(pattern)) {
    const index = match.index ?? 0;
    parent.append(document.createTextNode(text.slice(start, index)));
    const token = match[0];

    if (token.startsWith("**") && token.endsWith("**")) {
      const strong = document.createElement("strong");
      strong.textContent = token.slice(2, -2);
      parent.append(strong);
    } else if (token.startsWith("`") && token.endsWith("`")) {
      const code = document.createElement("code");
      code.textContent = token.slice(1, -1);
      parent.append(code);
    } else {
      const markdownLink = token.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/);
      const label = markdownLink ? markdownLink[1] : token;
      const rawUrl = markdownLink ? markdownLink[2] : token;
      const punctuation = markdownLink ? "" : (rawUrl.match(/[.,!?]+$/)?.[0] ?? "");
      const href = punctuation ? rawUrl.slice(0, -punctuation.length) : rawUrl;
      let parsedUrl;

      try {
        parsedUrl = new URL(href);
      } catch {
        parsedUrl = null;
      }

      if (parsedUrl && ["http:", "https:"].includes(parsedUrl.protocol)) {
        const link = document.createElement("a");
        link.href = parsedUrl.href;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = label;
        parent.append(link, document.createTextNode(punctuation));
      } else {
        parent.append(document.createTextNode(token));
      }
    }

    start = index + token.length;
  }

  parent.append(document.createTextNode(text.slice(start)));
}

function renderFormattedText(container, value) {
  if (!value.trim()) return;

  const lines = value.replace(/\r\n?/g, "\n").split("\n");
  let list = null;
  let listType = null;
  let paragraph = [];

  const flushParagraph = () => {
    if (paragraph.length === 0) return;
    const element = document.createElement("p");
    appendInline(element, paragraph.join(" "));
    container.append(element);
    paragraph = [];
  };

  const closeList = () => {
    list = null;
    listType = null;
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      flushParagraph();
      closeList();
      continue;
    }

    const heading = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (heading) {
      flushParagraph();
      closeList();
      const element = document.createElement(`h${Math.min(heading[1].length + 1, 4)}`);
      appendInline(element, heading[2]);
      container.append(element);
      continue;
    }

    const bullet = trimmed.match(/^[-*]\s+(.+)$/);
    const orderedItem = trimmed.match(/^\d+[.)]\s+(.+)$/);
    if (bullet || orderedItem) {
      flushParagraph();
      const nextType = orderedItem ? "ol" : "ul";
      if (!list || listType !== nextType) {
        closeList();
        list = document.createElement(nextType);
        listType = nextType;
        container.append(list);
      }
      const item = document.createElement("li");
      appendInline(item, (bullet ?? orderedItem)[1]);
      list.append(item);
      continue;
    }

    const quote = trimmed.match(/^>\s?(.*)$/);
    if (quote) {
      flushParagraph();
      closeList();
      const blockquote = document.createElement("blockquote");
      appendInline(blockquote, quote[1]);
      container.append(blockquote);
      continue;
    }

    closeList();
    paragraph.push(trimmed);
  }

  flushParagraph();
}

document.querySelector("#copy-plan").addEventListener("click", async () => {
  if (!currentPlan) return;

  const labels = {
    answer: "Travel plan",
    flight_results: "Flight information",
    hotel_results: "Hotel suggestions",
    itinerary: "Itinerary details",
  };
  const text = Object.entries(labels)
    .filter(([key]) => currentPlan[key].trim() !== "")
    .map(([key, label]) => `${label}\n${currentPlan[key]}`)
    .join("\n\n");

  try {
    await navigator.clipboard.writeText(text);
    actionFeedback.textContent = "Plan copied.";
  } catch {
    actionFeedback.textContent = "Copy isn’t available in this browser. You can select the plan text and copy it.";
  }
});

document.querySelector("#print-plan").addEventListener("click", () => {
  if (currentPlan) window.print();
});

function resetTrip() {
  currentPlan = null;
  requestField.value = "";
  errorPanel.hidden = true;
  requestStatus.hidden = true;
  folio.hidden = true;
  actionFeedback.textContent = "";
  answerContent.replaceChildren();
  emptyAnswerNote.hidden = true;
  supportingFields.forEach(({ detailId, contentId }) => {
    const detail = document.getElementById(detailId);
    detail.hidden = true;
    detail.open = false;
    document.getElementById(contentId).replaceChildren();
  });
  threadId = null;
  try {
    sessionStorage.removeItem("odyssey-thread-id");
  } catch {
    // A fresh in-memory thread is still used for the next request.
  }
  setPending(false);
  setMenuOpen(false);
}

updateSubmitState();
// Scroll-triggered entrances are progressive enhancement: content stays visible
// if GSAP does not load, and reduced-motion users skip the animation layer.
function initScrollMotion() {
  if (!window.gsap || !window.ScrollTrigger) return;

  gsap.registerPlugin(ScrollTrigger);

  const header = document.querySelector(".site-header");
  const hero = document.querySelector(".hero");
  if (header && hero) {
    gsap.fromTo(
      header,
      {
        backgroundColor: "rgba(255, 255, 255, 0)",
        borderBottomColor: "rgba(25, 23, 32, 0)",
        boxShadow: "0 8px 28px rgba(25, 23, 32, 0)",
        backdropFilter: "blur(0px) saturate(1)",
      },
      {
        backgroundColor: "rgba(255, 255, 255, 0.30)",
        borderBottomColor: "rgba(25, 23, 32, 0.09)",
        boxShadow: "0 8px 28px rgba(25, 23, 32, 0.1)",
        backdropFilter: "blur(8px) saturate(1)",
        ease: "none",
        scrollTrigger: {
          trigger: hero,
          start: "top top",
          end: "top top-=104",
          scrub: 0.5,
        },
      }
    );
  }

  const media = gsap.matchMedia();

  media.add("(prefers-reduced-motion: no-preference)", () => {
    const context = gsap.context(() => {
      const revealText = gsap.utils.toArray(
        ".feature-copy[data-reveal], .templates-heading[data-reveal], .process-heading[data-reveal], .faq-intro[data-reveal], .faq-list[data-reveal], .closing-cta[data-reveal]"
      );

      revealText.forEach((element) => {
        ScrollTrigger.create({
          trigger: element,
          start: "top 84%",
          once: true,
          onEnter: () => {
            gsap.fromTo(
              element,
              { y: 18, autoAlpha: 0, filter: "blur(3px)" },
              {
                y: 0,
                autoAlpha: 1,
                filter: "blur(0px)",
                duration: 0.72,
                ease: "power3.out",
                clearProps: "filter,opacity,transform",
              }
            );
          },
        });
      });

      gsap.utils.toArray(".feature-visual[data-reveal]").forEach((element) => {
        ScrollTrigger.create({
          trigger: element,
          start: "top 82%",
          once: true,
          onEnter: () => {
            gsap.fromTo(
              element,
              { y: 16, scale: 0.985, autoAlpha: 0 },
              {
                y: 0,
                scale: 1,
                autoAlpha: 1,
                duration: 0.9,
                ease: "power3.out",
                clearProps: "all",
              }
            );
          },
        });
      });

      const templateGrid = document.querySelector(".template-grid");
      const templateCards = gsap.utils.toArray(".template-card[data-reveal]");
      if (templateGrid && templateCards.length) {
        ScrollTrigger.create({
          trigger: templateGrid,
          start: "top 82%",
          once: true,
          onEnter: () => {
            gsap.fromTo(
              templateCards,
              { y: 15, autoAlpha: 0 },
              {
                y: 0,
                autoAlpha: 1,
                duration: 0.62,
                stagger: 0.075,
                ease: "power3.out",
                clearProps: "all",
              }
            );
          },
        });
      }

      const processSteps = gsap.utils.toArray(".process-step[data-reveal]");
      if (processSteps.length) {
        ScrollTrigger.create({
          trigger: ".process-track",
          start: "top 82%",
          once: true,
          onEnter: () => {
            gsap.fromTo(
              processSteps,
              { y: 12, autoAlpha: 0 },
              {
                y: 0,
                autoAlpha: 1,
                duration: 0.58,
                stagger: 0.1,
                ease: "power3.out",
                clearProps: "all",
              }
            );
          },
        });
      }
    }, document.body);

    return () => context.revert();
  });

  window.addEventListener("load", () => ScrollTrigger.refresh(), { once: true });
}

initScrollMotion();
