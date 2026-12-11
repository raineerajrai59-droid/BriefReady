# BriefReady Hackathon Demo Script (2–3 Minutes)

Presenter: **Neeraj Rai**

1. **Open BriefReady**
   - Show the landing screen and highlight the headline: *"Turn unclear requests into clear project briefs."*

2. **Explain the Problem in One Sentence**
   - *"Freelancers and student developers often lose time and money because clients send vague messages like 'build a modern website quickly,' and generic AI tools guess missing details instead of flagging them."*

3. **Paste a Realistic Client Request**
   - Click the **Restaurant Website** sample button (or paste `"Build a modern website for my restaurant quickly."`).
   - Point out the Privacy Notice showing stateless processing with no database or request logging.

4. **Click Analyse Request**
   - Execute a live backend request (`POST /api/v1/analyze`).

5. **Show Confirmed, Unclear, and Missing Counts**
   - Point to the Right Panel counts: Green **Confirmed**, Amber **Unclear**, and Red **Missing**.

6. **Demonstrate Source Evidence Highlighting**
   - Switch to the **Evidence** tab and click `Unclear design: 'modern'` and `Website purpose & domain`.
   - Show exact backend-calculated character offsets (`[chars 8:14]`, `[chars 15:40]`) highlighted directly in the original text.

7. **Explain Missing Decisions & Checklist Coverage**
   - Click a Red **Missing** finding (for example, `Number of pages` or `Hosting`).
   - Point out `"Not specified in the original request."` — zero fabricated evidence, derived strictly from the Website checklist.

8. **Open Prioritised Client Questions**
   - Open **Client Questions**, show `HIGH` / `MEDIUM` / `LOW` ordering, and edit one question inline (e.g., refine the deadline question).

9. **Review Confirmed-Only Brief & Deliverables**
   - Open **Project Brief** and highlight `"DRAFT — REVIEW BEFORE SHARING"`, showing Confirmed items separated from `"To be clarified."` and `"To be confirmed."`.
   - Open **Deliverables** to show Confirmed vs Unresolved vs Optional Suggestions.

10. **Copy or Export Reviewed Result**
    - Click **Copy Brief** or **Export PDF** to generate a stateless downloadable brief.

11. **Close with the Architecture Principle**
    - *"AI proposes, deterministic Python code verifies every phrase and checklist gap, and the developer stays in control: Never Assume. Always Clarify."*
