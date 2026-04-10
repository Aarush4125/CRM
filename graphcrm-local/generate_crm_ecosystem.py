import os
import pandas as pd
from synthetic_data.generate_companies import generate_companies
from synthetic_data.generate_leads import generate_leads
from synthetic_data.generate_campaigns import generate_campaigns
from synthetic_data.generate_events import generate_events
from synthetic_data.generate_sales_reps import generate_sales_reps
from synthetic_data.generate_relationships import generate_relationships
from synthetic_data.generate_activities import generate_activities
from synthetic_data.generate_conversions import generate_conversions

def main():
    print("🚀 Starting CRM Ecosystem Simulation...")
    
    # Create data directory
    if not os.path.exists('data'):
        os.makedirs('data')
    
    # 1. Generate Entities
    print("Generating Companies...")
    companies_df = generate_companies(num_companies=200)
    
    print("Generating Leads...")
    leads_df = generate_leads(companies_df, num_leads=2000)
    
    print("Generating Campaigns...")
    campaigns_df = generate_campaigns(num_campaigns=30)
    
    print("Generating Events...")
    events_df = generate_events(num_events=50)
    
    print("Generating Sales Reps...")
    reps_df = generate_sales_reps(num_reps=15)
    
    # 2. Generate Relationships (The Graph Edges)
    print("Generating Relationships (Edges)...")
    relationships_df = generate_relationships(leads_df, companies_df, campaigns_df, events_df, reps_df)
    
    # 3. Generate Time-Series Activities
    print("Generating Activities...")
    activities_df = generate_activities(leads_df, relationships_df, campaigns_df)
    
    # 4. Generate Labels (Conversions)
    print("Generating Conversion Labels...")
    conversions_df = generate_conversions(leads_df, activities_df, relationships_df, companies_df, events_df, reps_df)
    
    # 5. Save everything
    print("💾 Saving datasets to /data...")
    companies_df.to_csv('data/companies.csv', index=False)
    leads_df.to_csv('data/leads.csv', index=False)
    campaigns_df.to_csv('data/campaigns.csv', index=False)
    events_df.to_csv('data/events.csv', index=False)
    reps_df.to_csv('data/sales_reps.csv', index=False)
    relationships_df.to_csv('data/relationships.csv', index=False)
    activities_df.to_csv('data/activities.csv', index=False)
    conversions_df.to_csv('data/conversions.csv', index=False)
    
    print("✅ Simulation Complete!")
    print(f"Total Leads: {len(leads_df)}")
    print(f"Total Edges: {len(relationships_df)}")
    print(f"Total Activities: {len(activities_df)}")
    print(f"Conversion Rate: {(conversions_df['converted'].sum() / len(conversions_df) * 100):.2f}%")

if __name__ == "__main__":
    main()
