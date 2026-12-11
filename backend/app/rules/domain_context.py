from dataclasses import dataclass
from typing import Dict, List, Literal, Optional


DomainContextType = Literal[
    "rental_marketplace",
    "restaurant",
    "ecommerce",
    "education_management",
    "tutor_marketplace",
    "general",
]


@dataclass
class DynamicSlotSpec:
    slot_id: str
    label: str
    priority: Literal["HIGH", "MEDIUM", "LOW"]
    brief_section: str
    brief_category: str
    why_needed: str
    question: str
    selection_mode: Literal["single", "multiple"]
    options: List[str]
    allow_not_decided: bool
    keywords: List[str]


def detect_domain_context(canonical_text: str, project_type: str) -> DomainContextType:
    """Detect domain specialization from client text without inventing assumptions."""
    text = canonical_text.lower()

    rental_hits = sum(
        1
        for kw in ["rent", "rental", "hire", "driver", "car owner", "chauffeur", "vehicle", "lease"]
        if kw in text
    )
    if rental_hits >= 2 or ("rent" in text and ("driver" in text or "car" in text or "bike" in text or "equipment" in text)):
        return "rental_marketplace"

    if any(kw in text for kw in ["restaurant", "cafe", "bakery", "bistro", "diner", "food menu", "table booking", "table reservation"]):
        return "restaurant"

    if any(kw in text for kw in ["student", "school", "college", "university", "attendance", "gradebook", "exam", "classroom"]):
        return "education_management"

    if any(kw in text for kw in ["tutor", "tutors", "coaching", "home tutor"]):
        return "tutor_marketplace"

    if project_type == "ecommerce":
        return "ecommerce"

    return "general"


def get_dynamic_domain_slots(domain: DomainContextType) -> List[DynamicSlotSpec]:
    """Return dynamic domain-specific checklist slots for the detected domain."""
    if domain == "rental_marketplace":
        return [
            DynamicSlotSpec(
                slot_id="booking_process",
                label="Booking process",
                priority="HIGH",
                brief_section="Features",
                brief_category="functional_requirements",
                why_needed="Defines how renters request, confirm, and pay for a driver or rental period.",
                question="How should the booking process work?",
                selection_mode="single",
                options=[
                    "Instant booking with auto-matching",
                    "Request booking & owner/driver approval",
                    "Scheduled date & hourly/daily slot booking",
                    "Admin assigns driver manually",
                ],
                allow_not_decided=True,
                keywords=["instant booking", "request booking", "scheduled booking", "dispatch", "booking flow"],
            ),
            DynamicSlotSpec(
                slot_id="availability_management",
                label="Availability management",
                priority="HIGH",
                brief_section="Features",
                brief_category="functional_requirements",
                why_needed="Prevents double-bookings and lets drivers/owners control when they are active.",
                question="How should driver or vehicle availability be managed?",
                selection_mode="multiple",
                options=[
                    "Driver online/offline toggle",
                    "Calendar schedule with time slots",
                    "Automatic conflict prevention",
                    "Admin availability override",
                ],
                allow_not_decided=True,
                keywords=["availability", "calendar", "online/offline", "schedule"],
            ),
            DynamicSlotSpec(
                slot_id="cancellation_policy",
                label="Cancellation policy",
                priority="MEDIUM",
                brief_section="Open Decisions",
                brief_category="functional_requirements",
                why_needed="Determines refund calculations, cutoff windows, and penalty logic before checkout is built.",
                question="What cancellation policy should apply to bookings?",
                selection_mode="single",
                options=[
                    "Free cancellation up to cutoff window (e.g. 24 hrs)",
                    "Partial cancellation fee after confirmation",
                    "No refund after driver dispatch",
                    "Admin handles refunds manually",
                ],
                allow_not_decided=True,
                keywords=["cancellation", "refund", "cancel"],
            ),
            DynamicSlotSpec(
                slot_id="location_tracking",
                label="Location tracking",
                priority="HIGH",
                brief_section="Features",
                brief_category="technical_requirements",
                why_needed="Live GPS tracking requires Google Maps/Mapbox APIs, background permissions, and higher cost than address entry.",
                question="What level of location or GPS tracking is needed?",
                selection_mode="single",
                options=[
                    "Live real-time GPS tracking on map",
                    "Pickup & drop address selection only",
                    "City / service zone matching only",
                    "No map or GPS tracking needed",
                ],
                allow_not_decided=True,
                keywords=["gps", "live tracking", "google maps", "mapbox", "location tracking"],
            ),
        ]

    if domain == "restaurant":
        return [
            DynamicSlotSpec(
                slot_id="menu_management",
                label="Menu management",
                priority="HIGH",
                brief_section="Features",
                brief_category="functional_requirements",
                why_needed="Clarifies whether staff will update dishes/prices frequently in an admin panel or use a fixed menu.",
                question="How should the restaurant menu be displayed and updated?",
                selection_mode="single",
                options=[
                    "Interactive categorised menu with admin editor",
                    "Static web menu (rare updates)",
                    "Downloadable PDF menu",
                    "Menu with custom add-ons & dietary tags",
                ],
                allow_not_decided=True,
                keywords=["menu management", "cms menu", "pdf menu", "menu categories"],
            ),
            DynamicSlotSpec(
                slot_id="online_ordering",
                label="Online ordering",
                priority="HIGH",
                brief_section="Features",
                brief_category="functional_requirements",
                why_needed="Determines whether cart, checkout, and order alerts must be built into the website.",
                question="Should customers be able to place food orders directly on the website?",
                selection_mode="single",
                options=[
                    "Built-in cart & online ordering checkout",
                    "WhatsApp / phone order forwarding",
                    "Link to external food delivery platforms",
                    "No online ordering needed",
                ],
                allow_not_decided=True,
                keywords=["online ordering", "order online", "food ordering", "takeaway order"],
            ),
            DynamicSlotSpec(
                slot_id="table_reservations",
                label="Table reservations",
                priority="MEDIUM",
                brief_section="Features",
                brief_category="functional_requirements",
                why_needed="Determines if real-time table capacity or a simple reservation request form is required.",
                question="How should table reservations work?",
                selection_mode="single",
                options=[
                    "Simple booking request form (date, time, guests)",
                    "Real-time table availability & confirmation",
                    "Link to third-party booking tool",
                    "No table reservations needed",
                ],
                allow_not_decided=True,
                keywords=["table booking", "table reservation", "table reservations", "book a table", "reservation"],
            ),
            DynamicSlotSpec(
                slot_id="delivery_options",
                label="Delivery & pickup options",
                priority="HIGH",
                brief_section="Features",
                brief_category="functional_requirements",
                why_needed="Clarifies delivery radius fees, takeaway pickup flows, and payment-on-delivery needs.",
                question="Which delivery or pickup options should the restaurant support?",
                selection_mode="multiple",
                options=[
                    "Self-pickup / Takeaway at counter",
                    "Restaurant-managed local delivery",
                    "Third-party delivery integration",
                    "Dine-in only (no delivery)",
                ],
                allow_not_decided=True,
                keywords=["delivery", "takeaway", "pickup", "dine-in"],
            ),
            DynamicSlotSpec(
                slot_id="payment_integration",
                label="Payment methods",
                priority="HIGH",
                brief_section="Features",
                brief_category="payment_requirements",
                why_needed="Defines whether online payments or cash-on-delivery/counter payments must be supported.",
                question="How should payments work?",
                selection_mode="multiple",
                options=[
                    "UPI",
                    "Credit/Debit Card",
                    "Net Banking",
                    "Cash on Delivery",
                    "Cash Payment",
                    "No Payment Required",
                ],
                allow_not_decided=True,
                keywords=["upi", "credit card", "debit card", "stripe", "razorpay", "cash on delivery", "pay at restaurant"],
            ),
        ]

    if domain == "education_management":
        return [
            DynamicSlotSpec(
                slot_id="student_modules",
                label="Student management modules",
                priority="HIGH",
                brief_section="Features",
                brief_category="functional_requirements",
                why_needed="Student systems vary widely—confirming modules prevents building unnecessary subsystems.",
                question="Which student management features are required in version one?",
                selection_mode="multiple",
                options=[
                    "Student profiles & enrollment records",
                    "Attendance tracking",
                    "Grades, exams & report cards",
                    "Fee tracking & receipts",
                    "Class timetable & batch management",
                ],
                allow_not_decided=True,
                keywords=["attendance", "grades", "report cards", "fee", "timetable", "enrollment"],
            ),
        ]

    return []


def get_domain_option_overrides(domain: DomainContextType) -> Dict[str, Dict[str, object]]:
    """Tailor options on shared slots (such as Target Users and User Roles) for the domain."""
    if domain == "rental_marketplace":
        return {
            "target_users": {
                "options": [
                    "Car Owners",
                    "Drivers / Chauffeurs",
                    "General Public",
                    "Registered Customers",
                    "Administrators",
                ]
            },
            "user_roles": {
                "options": [
                    "Car Owner",
                    "Driver",
                    "Customer/User",
                    "Admin",
                    "Dispatcher / Manager",
                ]
            },
        }
    if domain == "restaurant":
        return {
            "target_users": {
                "options": [
                    "Restaurant Diners / General Public",
                    "Registered Customers",
                    "Restaurant Staff / Kitchen",
                    "Restaurant Owner / Admin",
                ]
            },
        }
    if domain == "education_management":
        return {
            "target_users": {
                "options": [
                    "Administrators",
                    "Teachers / Faculty",
                    "Students",
                    "Parents / Guardians",
                    "Office Staff",
                ]
            },
            "user_roles": {
                "options": [
                    "Admin",
                    "Super Admin",
                    "Teacher / Faculty",
                    "Student",
                    "Parent / Guardian",
                    "Manager / Staff",
                ]
            },
        }
    if domain == "tutor_marketplace":
        return {
            "target_users": {
                "options": [
                    "Students / Parents",
                    "Home Tutors",
                    "Registered Customers",
                    "Administrators",
                ]
            },
            "user_roles": {
                "options": [
                    "Customer/User (Student/Parent)",
                    "Service Provider (Home Tutor)",
                    "Admin",
                    "Manager",
                ]
            },
        }
    return {}


def get_unclear_question_spec(
    term: str,
    vague_category: str,
    fallback_question: str,
) -> Dict[str, object]:
    """Return structured selectable options and explanation for Unclear terms."""
    lower = term.lower().strip()

    if vague_category == "timeline" or lower in {"quickly", "quick", "fast", "asap", "soon", "urgent", "urgently", "jaldi"}:
        return {
            "question": "What is the expected delivery timeline?",
            "why_needed": f"The phrase '{term}' expresses urgency without a calendar date or sprint estimate.",
            "selection_mode": "single",
            "options": ["1 Week", "2 Weeks", "1 Month", "2–3 Months", "Flexible Timeline"],
            "brief_category": "timeline",
        }

    if vague_category == "design" or lower in {"modern", "clean", "sleek", "minimal", "minimalist", "attractive", "nice", "professional"}:
        label = term if lower in {"modern", "clean", "minimal", "professional"} else "the visual style"
        return {
            "question": f"What does '{label}' mean to the client?",
            "why_needed": f"Design words like '{term}' are subjective and require concrete style direction.",
            "selection_mode": "multiple",
            "options": [
                "Minimal design",
                "Professional business design",
                "Animation-rich design",
                "Premium design",
                "Reference website available",
            ],
            "brief_category": "design_preferences",
        }

    if vague_category == "comparison" or lower.startswith("like ") or "similar to" in lower:
        return {
            "question": f"Which specific workflows from '{term}' are required in version one?",
            "why_needed": f"Comparing to '{term}' leaves actual features, complexity, and edge cases open.",
            "selection_mode": "multiple",
            "options": [
                "User matching & booking requests",
                "Real-time map & location tracking",
                "In-app payments & digital receipts",
                "Ratings, reviews & profiles",
                "In-app notifications & messaging",
            ],
            "brief_category": "functional_requirements",
        }

    if lower in {"simple", "basic", "standard", "complete", "full-featured", "everything"}:
        return {
            "question": f"What specific scope does '{term}' cover for the first release?",
            "why_needed": f"Scope modifiers like '{term}' do not define which screens or workflows are mandatory.",
            "selection_mode": "multiple",
            "options": [
                "Core essential workflows only (MVP)",
                "Guided simple screens for non-technical users",
                "Admin dashboard + basic reporting",
                "Phased delivery (core first, extras later)",
            ],
            "brief_category": "functional_requirements",
        }

    return {
        "question": fallback_question,
        "why_needed": f"The wording '{term}' is subjective or incomplete and needs measurable criteria.",
        "selection_mode": "multiple",
        "options": [
            "Keep essential v1 scope minimal",
            "Require high visual & UX polish",
            "Prioritise performance & scalability",
            "Client will share detailed specifications",
        ],
        "brief_category": "functional_requirements",
    }
