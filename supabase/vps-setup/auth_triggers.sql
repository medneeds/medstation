-- Triggers em auth.users recriados no self-host (funções estão em supabase/schema.sql)

CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION handle_new_user();
CREATE TRIGGER on_auth_user_created_initialize_trial AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION initialize_signup_trial();
CREATE TRIGGER on_auth_user_created_link_purchases AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION link_one_time_purchases_on_signup();
CREATE TRIGGER on_auth_user_created_link_lead AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION link_lead_on_signup();
