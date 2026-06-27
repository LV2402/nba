import sys
import os
import datetime

# Add parent directory to path so we can import services
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from services.database import db, memory_collection, actions_collection, knowledge_collection

def seed_database():
    print("Connecting to MongoDB...")
    
    # Clean existing data
    print("Clearing collections...")
    memory_collection.delete_many({})
    actions_collection.delete_many({})
    
    print("Seeding customer history (memory)...")
    
    # Fake history data
    history_data = [
        {
            "customer": "Acme Corp",
            "date": "2026-06-10",
            "transcript": "We love the product but the current tier is getting very expensive. We're looking at some cheaper options like CompetitorX to cut our costs.",
            "actions_taken": [
                {
                    "title": "Schedule Executive Business Review (EBR)",
                    "description": "Arrange a meeting with key business decision makers.",
                    "confidence": 0.95,
                    "reasoning": "High churn risk and competitor mention requires executive engagement.",
                    "evidence": ["Churn Risk Playbook"],
                    "status": "approved",
                    "outcome": "Successfully completed. Customer agreed to discuss custom pricing instead of canceling."
                },
                {
                    "title": "Offer Success Plan Audit",
                    "description": "Analyze account usage to identify optimization areas.",
                    "confidence": 0.85,
                    "reasoning": "Pricing concerns can be mitigated by demonstrating optimized usage.",
                    "evidence": ["Churn Risk Playbook"],
                    "status": "approved",
                    "outcome": "Completed. Found 15% unused seats that we re-allocated, showing proactive value."
                }
            ]
        },
        {
            "customer": "Acme Corp",
            "date": "2026-03-15",
            "transcript": "Our support tickets are taking too long to resolve. We had 6 tickets last month about the reporting module being slow.",
            "actions_taken": [
                {
                    "title": "Proactive Product Training Session",
                    "description": "Schedule a training webinar focused on the reporting dashboard.",
                    "confidence": 0.9,
                    "reasoning": "High support ticket frequency for reporting warrants custom training.",
                    "evidence": ["Support Ticket Patterns"],
                    "status": "approved",
                    "outcome": "Completed. Trained 12 users. Support ticket volume for reporting dropped by 80%."
                }
            ]
        },
        {
            "customer": "Globex",
            "date": "2026-06-15",
            "transcript": "The system crashed during our weekly batch processing on Friday. We lost almost 2 hours of data entry and our team was locked out.",
            "actions_taken": [
                {
                    "title": "Escalate to Engineering & Support",
                    "description": "Trigger emergency escalation path for severe system crash.",
                    "confidence": 0.98,
                    "reasoning": "Outage causing loss of operations requires immediate escalation.",
                    "evidence": ["Escalation Procedure"],
                    "status": "approved",
                    "outcome": "Resolved within 1.5 hours. SLA credit of 5% issued to customer."
                }
            ]
        },
        {
            "customer": "Initech",
            "date": "2026-05-20",
            "transcript": "Just wanted to let you know that Sarah, our main administrator and champion, is leaving the company next week. John from the IT department will be taking over.",
            "actions_taken": [
                {
                    "title": "Identify & Engage New Executive Sponsor",
                    "description": "Schedule introduction call with John, the new administrator.",
                    "confidence": 0.92,
                    "reasoning": "Main champion departure requires quick outreach to the new stakeholder.",
                    "evidence": ["Executive Sponsor Engagement"],
                    "status": "approved",
                    "outcome": "Completed. John is onboarded and shared relationship summary."
                }
            ]
        },
        {
            "customer": "Umbrella Corp",
            "date": "2026-06-01",
            "transcript": "We've added 20 new team members and we're getting warnings that we've reached our user seat limits on our current plan.",
            "actions_taken": [
                {
                    "title": "Initiate Upsell & ROI Presentation",
                    "description": "Present premium plan pricing, extra features, and ROI.",
                    "confidence": 0.9,
                    "reasoning": "Customer hitting user limits and expanding team triggers upsell play.",
                    "evidence": ["Upsell Trigger Guide"],
                    "status": "approved",
                    "outcome": "Closed upsell. Customer upgraded to Enterprise tier, adding $1,200 MRR."
                }
            ]
        }
    ]
    
    # Insert data
    memory_collection.insert_many(history_data)
    print(f"Successfully seeded {len(history_data)} customer memory records!")
    
    print("Database seeding completed successfully!")

if __name__ == "__main__":
    seed_database()
