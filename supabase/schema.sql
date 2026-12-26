--
-- PostgreSQL database dump
--

\restrict 0j7uJluGZ2PWhGeUbrolwqOofO11YjBRdyWqiiy4ncl0gW82lAceBhpa87lQRb3

-- Dumped from database version 17.6
-- Dumped by pg_dump version 17.6

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA public;


--
-- Name: app_role; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.app_role AS ENUM (
    'admin',
    'user',
    'support'
);


--
-- Name: apply_intern_signup_to_profile(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.apply_intern_signup_to_profile() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE v_email text; r record;
BEGIN
  SELECT lower(email) INTO v_email FROM auth.users WHERE id = NEW.id;
  IF v_email IS NULL THEN RETURN NEW; END IF;
  SELECT * INTO r FROM public.intern_campaign_signups WHERE email = v_email ORDER BY created_at LIMIT 1;
  IF r.id IS NULL THEN RETURN NEW; END IF;
  NEW.professional_status := 'interno';
  NEW.medical_school := r.medical_school;
  NEW.current_period := r.current_period;
  NEW.city := r.city; NEW.state := r.state; NEW.graduation_year := r.graduation_year;
  NEW.full_name := coalesce(nullif(NEW.full_name,''), r.full_name);
  NEW.phone := coalesce(nullif(NEW.phone,''), r.phone);
  UPDATE public.intern_campaign_signups SET converted_user_id = NEW.id WHERE id = r.id AND converted_user_id IS NULL;
  RETURN NEW;
EXCEPTION WHEN others THEN RETURN NEW;
END $$;


--
-- Name: cleanup_old_rate_limits(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cleanup_old_rate_limits() RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  DELETE FROM public.rate_limits 
  WHERE window_start < now() - interval '24 hours';
END;
$$;


--
-- Name: create_admin_notification(text, text, text, text, text, uuid, jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.create_admin_notification(p_type text, p_title text, p_message text DEFAULT NULL::text, p_link text DEFAULT NULL::text, p_severity text DEFAULT 'info'::text, p_reference_id uuid DEFAULT NULL::uuid, p_metadata jsonb DEFAULT '{}'::jsonb) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE nid uuid;
BEGIN
  INSERT INTO public.admin_notifications (type, title, message, link, severity, reference_id, metadata)
  VALUES (p_type, p_title, p_message, p_link, p_severity, p_reference_id, p_metadata)
  RETURNING id INTO nid;
  RETURN nid;
END; $$;


--
-- Name: create_notification(uuid, text, text, text, text, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.create_notification(p_user_id uuid, p_title text, p_message text, p_type text DEFAULT 'info'::text, p_reference_type text DEFAULT NULL::text, p_reference_id uuid DEFAULT NULL::uuid) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  notification_id UUID;
BEGIN
  INSERT INTO public.notifications (
    user_id,
    title,
    message,
    type,
    reference_type,
    reference_id
  ) VALUES (
    p_user_id,
    p_title,
    p_message,
    p_type,
    p_reference_type,
    p_reference_id
  )
  RETURNING id INTO notification_id;
  
  RETURN notification_id;
END;
$$;


--
-- Name: generate_document_number(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.generate_document_number(doc_type text) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $_$
DECLARE
  current_year TEXT;
  sequence_num INTEGER;
  new_number TEXT;
  prefix TEXT;
BEGIN
  current_year := TO_CHAR(NOW(), 'YYYY');
  
  -- Determinar prefixo baseado no tipo
  CASE doc_type
    WHEN 'laudo' THEN prefix := 'LD';
    WHEN 'relatorio' THEN prefix := 'RL';
    WHEN 'atestado' THEN prefix := 'AT';
    ELSE prefix := 'DC';
  END CASE;
  
  -- Obter próximo número da sequência para este ano e tipo
  SELECT COALESCE(MAX(
    CAST(SUBSTRING(document_number FROM '\d+$') AS INTEGER)
  ), 0) + 1
  INTO sequence_num
  FROM public.medical_documents
  WHERE document_number LIKE prefix || '-' || current_year || '-%';
  
  -- Formato: XX-YYYY-00001
  new_number := prefix || '-' || current_year || '-' || LPAD(sequence_num::TEXT, 5, '0');
  
  RETURN new_number;
END;
$_$;


--
-- Name: generate_exam_request_number(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.generate_exam_request_number() RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $_$
DECLARE
  current_year TEXT;
  sequence_num INTEGER;
  new_number TEXT;
BEGIN
  current_year := TO_CHAR(NOW(), 'YYYY');
  
  -- Get the next sequence number for this year
  SELECT COALESCE(MAX(
    CAST(SUBSTRING(request_number FROM '\d+$') AS INTEGER)
  ), 0) + 1
  INTO sequence_num
  FROM public.exam_requests
  WHERE request_number LIKE 'EX-' || current_year || '-%';
  
  -- Format: EX-YYYY-00001
  new_number := 'EX-' || current_year || '-' || LPAD(sequence_num::TEXT, 5, '0');
  
  RETURN new_number;
END;
$_$;


--
-- Name: generate_prescription_number(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.generate_prescription_number() RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $_$
DECLARE
  current_year TEXT;
  sequence_num INTEGER;
  new_number TEXT;
BEGIN
  current_year := TO_CHAR(NOW(), 'YYYY');
  
  -- Get the next sequence number for this year
  SELECT COALESCE(MAX(
    CAST(SUBSTRING(prescription_number FROM '\d+$') AS INTEGER)
  ), 0) + 1
  INTO sequence_num
  FROM public.prescriptions
  WHERE prescription_number LIKE 'RX-' || current_year || '-%';
  
  -- Format: RX-YYYY-00001
  new_number := 'RX-' || current_year || '-' || LPAD(sequence_num::TEXT, 5, '0');
  
  RETURN new_number;
END;
$_$;


--
-- Name: get_public_referral_settings(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_public_referral_settings() RETURNS TABLE(active boolean, referred_discount_percent integer, referrer_reward_days integer, max_rewards_per_referrer integer)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT s.active, s.referred_discount_percent, s.referrer_reward_days, s.max_rewards_per_referrer
  FROM public.referral_settings s
  WHERE s.id = 1 AND auth.uid() IS NOT NULL
$$;


--
-- Name: handle_new_user(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.handle_new_user() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, phone, crm, crm_state)
  VALUES (
    new.id,
    COALESCE(new.raw_user_meta_data->>'full_name', new.email),
    NULLIF(new.raw_user_meta_data->>'phone', ''),
    NULLIF(new.raw_user_meta_data->>'crm', ''),
    NULLIF(new.raw_user_meta_data->>'crm_state', '')
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_onboarding (user_id)
  VALUES (new.id)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN new;
END;
$$;


--
-- Name: handle_updated_at(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.handle_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;


--
-- Name: has_active_courtesy(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.has_active_courtesy(_user_id uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.courtesy_access
    WHERE user_id = _user_id
      AND (expires_at IS NULL OR expires_at > now())
  )
$$;


--
-- Name: has_role(uuid, public.app_role); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.has_role(_user_id uuid, _role public.app_role) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;


--
-- Name: initialize_signup_trial(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.initialize_signup_trial() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  started_at timestamptz;
BEGIN
  started_at := COALESCE(new.created_at, now());

  INSERT INTO public.user_access (
    user_id,
    trial_started_at,
    trial_ends_at,
    trial_source,
    trial_consumed_at
  )
  VALUES (
    new.id,
    started_at,
    started_at + interval '7 days',
    'signup',
    started_at
  )
  ON CONFLICT (user_id) DO NOTHING;

  RETURN new;
END;
$$;


--
-- Name: intern_spots_taken(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.intern_spots_taken() RETURNS integer
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT count(*)::int FROM public.intern_campaign_signups WHERE campaign = 'internos-30';
$$;


--
-- Name: is_feature_enabled(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.is_feature_enabled(_key text) RETURNS boolean
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  f record;
  uid uuid := auth.uid();
  h int := 0;
BEGIN
  SELECT * INTO f FROM public.feature_flags WHERE key = _key;
  IF NOT FOUND THEN RETURN false; END IF;
  IF uid IS NOT NULL AND f.disabled_users @> ARRAY[uid] THEN RETURN false; END IF;
  IF uid IS NOT NULL AND f.enabled_users @> ARRAY[uid] THEN RETURN true; END IF;
  IF f.enabled_global THEN RETURN true; END IF;
  IF f.rollout_pct > 0 AND uid IS NOT NULL THEN
    SELECT COALESCE(SUM(ascii(c)), 0) INTO h FROM regexp_split_to_table(uid::text, '') AS c;
    RETURN (h % 100) < f.rollout_pct;
  END IF;
  RETURN false;
END;
$$;


--
-- Name: is_staff(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.is_staff(_user_id uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role IN ('admin','support')
  )
$$;


--
-- Name: link_lead_on_signup(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.link_lead_on_signup() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  UPDATE public.leads
     SET converted_user_id = new.id,
         updated_at = now()
   WHERE converted_user_id IS NULL
     AND lower(email) = lower(new.email);
  RETURN new;
END;
$$;


--
-- Name: link_one_time_purchases_on_signup(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.link_one_time_purchases_on_signup() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  v_access_end timestamptz;
BEGIN
  BEGIN
    UPDATE public.stripe_one_time_purchases
       SET user_id = new.id,
           updated_at = now()
     WHERE user_id IS NULL
       AND email IS NOT NULL
       AND lower(email) = lower(new.email);

    SELECT max(access_end) INTO v_access_end
      FROM public.stripe_one_time_purchases
     WHERE user_id = new.id AND status = 'paid';

    IF v_access_end IS NOT NULL THEN
      UPDATE public.user_access
         SET paid_access_until = greatest(coalesce(paid_access_until, v_access_end), v_access_end),
             updated_at = now()
       WHERE user_id = new.id;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    -- Nunca bloquear o cadastro por causa do vínculo da compra.
    NULL;
  END;
  RETURN new;
END;
$$;


--
-- Name: notify_admin_new_user(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.notify_admin_new_user() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE total int;
BEGIN
  PERFORM public.create_admin_notification(
    'new_user',
    'Novo usuário cadastrado',
    COALESCE(NEW.full_name, 'Usuário sem nome'),
    '/admin/usuarios?u=' || NEW.id::text,
    'success',
    NEW.id,
    '{}'::jsonb
  );

  SELECT count(*) INTO total FROM public.profiles;
  IF total > 0 AND total % 25 = 0 THEN
    PERFORM public.create_admin_notification(
      'milestone',
      'Marco alcançado: ' || total || ' usuários',
      'A plataforma acaba de atingir ' || total || ' usuários cadastrados.',
      '/admin/usuarios',
      'milestone',
      NULL,
      jsonb_build_object('total_users', total)
    );
  END IF;
  RETURN NEW;
END; $$;


--
-- Name: notify_admin_referral_converted(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.notify_admin_referral_converted() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  IF NEW.status = 'converted' AND (OLD.status IS DISTINCT FROM 'converted') THEN
    PERFORM public.create_admin_notification(
      'sale',
      'Nova venda por indicação',
      'Indicação ' || NEW.code || ' foi convertida em assinatura.',
      '/admin/indicacoes',
      'success',
      NEW.id,
      jsonb_build_object('code', NEW.code)
    );
  END IF;
  RETURN NEW;
END; $$;


--
-- Name: notify_admin_support_ticket(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.notify_admin_support_ticket() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  PERFORM public.create_admin_notification(
    'support_ticket',
    'Novo ticket de suporte',
    NEW.subject,
    '/admin/suporte?ticket=' || NEW.id::text,
    CASE WHEN NEW.priority IN ('high','urgent') THEN 'critical' ELSE 'info' END,
    NEW.id,
    jsonb_build_object('priority', NEW.priority, 'user_id', NEW.user_id)
  );
  RETURN NEW;
END; $$;


--
-- Name: notify_exam_request_completed(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.notify_exam_request_completed() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  IF NEW.status = 'completed' AND OLD.status != 'completed' THEN
    PERFORM public.create_notification(
      NEW.user_id,
      'Exame concluído',
      'A solicitação de exame ' || NEW.request_number || ' foi marcada como concluída.',
      'success',
      'exam_request',
      NEW.id
    );
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: notify_exam_request_created(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.notify_exam_request_created() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  PERFORM public.create_notification(
    NEW.user_id,
    'Nova solicitação de exame',
    'Solicitação de exame ' || NEW.request_number || ' criada com sucesso.',
    'info',
    'exam_request',
    NEW.id
  );
  RETURN NEW;
END;
$$;


--
-- Name: notify_prescription_pending_signature(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.notify_prescription_pending_signature() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  IF NEW.status = 'pending_signature' THEN
    PERFORM public.create_notification(
      NEW.user_id,
      'Prescrição aguardando assinatura',
      'A prescrição ' || NEW.prescription_number || ' está aguardando sua assinatura digital.',
      'warning',
      'prescription',
      NEW.id
    );
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: prompt_library_count_use(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.prompt_library_count_use(p_item uuid) RETURNS void
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  UPDATE public.prompt_library_items SET use_count = use_count + 1
  WHERE id = p_item AND hidden = false AND auth.uid() IS NOT NULL;
$$;


--
-- Name: prompt_library_refresh_rating(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.prompt_library_refresh_rating() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE target uuid := COALESCE(NEW.item_id, OLD.item_id);
BEGIN
  UPDATE public.prompt_library_items i SET
    rating_avg = COALESCE((SELECT round(avg(stars)::numeric, 2) FROM public.prompt_library_ratings WHERE item_id = target), 0),
    rating_count = (SELECT count(*) FROM public.prompt_library_ratings WHERE item_id = target)
  WHERE i.id = target;
  RETURN NULL;
END $$;


--
-- Name: prompt_library_set_author(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.prompt_library_set_author() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE p record;
BEGIN
  SELECT full_name, specialty, professional_status INTO p FROM public.profiles WHERE id = NEW.author_id;
  NEW.author_name := COALESCE(NULLIF(btrim(p.full_name), ''), 'Médico(a) MedStation');
  NEW.author_specialty := COALESCE(NULLIF(btrim(p.specialty), ''),
    CASE WHEN p.professional_status = 'intern' THEN 'Interno(a) de Medicina' ELSE 'Médico(a)' END);
  IF TG_OP = 'INSERT' THEN
    NEW.rating_avg := 0; NEW.rating_count := 0; NEW.use_count := 0; NEW.hidden := false;
    NEW.created_at := now(); NEW.updated_at := now();
  ELSE
    NEW.updated_at := now();
  END IF;
  RETURN NEW;
END $$;


--
-- Name: prompt_library_set_hidden(uuid, boolean); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.prompt_library_set_hidden(p_item uuid, p_hidden boolean) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  IF NOT public.is_staff(auth.uid()) THEN RAISE EXCEPTION 'Somente a equipe MedStation'; END IF;
  UPDATE public.prompt_library_items SET hidden = p_hidden WHERE id = p_item;
END $$;


--
-- Name: save_note_version(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.save_note_version() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  max_version INTEGER;
BEGIN
  -- Only create version if content or title changed
  IF OLD.title IS DISTINCT FROM NEW.title OR OLD.content IS DISTINCT FROM NEW.content THEN
    -- Get the current max version number
    SELECT COALESCE(MAX(version_number), 0) INTO max_version
    FROM public.note_versions
    WHERE note_id = NEW.id;
    
    -- Insert new version
    INSERT INTO public.note_versions (note_id, title, content, version_number)
    VALUES (NEW.id, OLD.title, OLD.content, max_version + 1);
  END IF;
  
  RETURN NEW;
END;
$$;


--
-- Name: search_cases(text, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.search_cases(search_query text, user_uuid uuid) RETURNS TABLE(id uuid, title text, notes text, chief_complaint text, status text, tags text[], patient_name text, created_at timestamp with time zone, updated_at timestamp with time zone, rank real)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  caller_uuid uuid;
BEGIN
  caller_uuid := auth.uid();

  IF caller_uuid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '42501';
  END IF;

  IF user_uuid IS DISTINCT FROM caller_uuid THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    c.id,
    c.title,
    c.notes,
    c.chief_complaint,
    c.status,
    c.tags,
    p.name AS patient_name,
    c.created_at,
    c.updated_at,
    ts_rank(
      to_tsvector('portuguese', coalesce(c.title, '') || ' ' || coalesce(c.notes, '') || ' ' || coalesce(c.chief_complaint, '') || ' ' || coalesce(p.name, '')),
      plainto_tsquery('portuguese', search_query)
    ) AS rank
  FROM public.cases c
  LEFT JOIN public.patients p ON p.id = c.patient_id
  WHERE c.user_id = caller_uuid
    AND (
      to_tsvector('portuguese', coalesce(c.title, '') || ' ' || coalesce(c.notes, '') || ' ' || coalesce(c.chief_complaint, '') || ' ' || coalesce(p.name, ''))
      @@ plainto_tsquery('portuguese', search_query)
      OR search_query = ''
    )
  ORDER BY rank DESC, c.updated_at DESC;
END;
$$;


--
-- Name: submit_intern_signup(text, text, text, text, text, text, text, integer, jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.submit_intern_signup(p_full_name text, p_email text, p_phone text, p_medical_school text, p_current_period text, p_city text, p_state text, p_graduation_year integer, p_utm jsonb DEFAULT '{}'::jsonb) RETURNS TABLE(queue_position bigint, already boolean)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $_$
DECLARE
  v_email text := lower(trim(p_email));
  v_id uuid; v_created timestamptz; v_already boolean := false; v_user uuid;
BEGIN
  IF length(trim(coalesce(p_full_name,''))) < 3 OR length(p_full_name) > 120 THEN RAISE EXCEPTION 'invalid_name'; END IF;
  IF v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' OR length(v_email) > 255 THEN RAISE EXCEPTION 'invalid_email'; END IF;
  IF length(regexp_replace(coalesce(p_phone,''), '\D', '', 'g')) NOT BETWEEN 10 AND 11 THEN RAISE EXCEPTION 'invalid_phone'; END IF;
  IF length(trim(coalesce(p_medical_school,''))) < 2 OR length(p_medical_school) > 160 THEN RAISE EXCEPTION 'invalid_school'; END IF;
  IF length(trim(coalesce(p_current_period,''))) < 1 OR length(p_current_period) > 40 THEN RAISE EXCEPTION 'invalid_period'; END IF;
  IF length(trim(coalesce(p_city,''))) < 2 OR length(p_city) > 100 THEN RAISE EXCEPTION 'invalid_city'; END IF;
  IF p_state !~ '^[A-Z]{2}$' THEN RAISE EXCEPTION 'invalid_state'; END IF;
  IF p_graduation_year NOT BETWEEN 2024 AND 2040 THEN RAISE EXCEPTION 'invalid_year'; END IF;

  SELECT s.id, s.created_at INTO v_id, v_created FROM public.intern_campaign_signups s
   WHERE s.campaign = 'internos-30' AND s.email = v_email;
  IF v_id IS NOT NULL THEN
    v_already := true;
  ELSE
    SELECT u.id INTO v_user FROM auth.users u WHERE lower(u.email) = v_email LIMIT 1;
    INSERT INTO public.intern_campaign_signups (full_name, email, phone, medical_school, current_period, city, state, graduation_year, utm, converted_user_id)
    VALUES (trim(p_full_name), v_email, regexp_replace(p_phone, '\D', '', 'g'), trim(p_medical_school), trim(p_current_period), trim(p_city), p_state, p_graduation_year, coalesce(p_utm,'{}'::jsonb), v_user)
    RETURNING id, created_at INTO v_id, v_created;
    IF v_user IS NOT NULL THEN
      UPDATE public.profiles p SET professional_status = 'interno', medical_school = trim(p_medical_school),
        current_period = trim(p_current_period), city = trim(p_city), state = p_state,
        graduation_year = p_graduation_year,
        full_name = coalesce(nullif(p.full_name,''), trim(p_full_name)),
        phone = coalesce(nullif(p.phone,''), regexp_replace(p_phone, '\D', '', 'g'))
       WHERE p.id = v_user AND (p.crm IS NULL OR p.crm = '');
    END IF;
  END IF;
  RETURN QUERY SELECT (SELECT count(*) FROM public.intern_campaign_signups s
                        WHERE s.campaign = 'internos-30' AND (s.created_at, s.id) <= (v_created, v_id)), v_already;
END $_$;


--
-- Name: update_updated_at_column(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.update_updated_at_column() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: active_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.active_sessions (
    user_id uuid NOT NULL,
    device_hash text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: admin_notification_prefs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.admin_notification_prefs (
    user_id uuid NOT NULL,
    support_ticket boolean DEFAULT true NOT NULL,
    new_user boolean DEFAULT true NOT NULL,
    sale boolean DEFAULT true NOT NULL,
    milestone boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: admin_notification_reads; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.admin_notification_reads (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    notification_id uuid NOT NULL,
    user_id uuid NOT NULL,
    read_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: admin_notifications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.admin_notifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    type text NOT NULL,
    title text NOT NULL,
    message text,
    link text,
    severity text DEFAULT 'info'::text NOT NULL,
    reference_id uuid,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: ai_usage_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ai_usage_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    assistant text,
    function_name text NOT NULL,
    model text,
    input_tokens integer DEFAULT 0,
    output_tokens integer DEFAULT 0,
    total_tokens integer DEFAULT 0,
    cost_usd numeric(12,6) DEFAULT 0,
    latency_ms integer,
    status text DEFAULT 'success'::text,
    metadata jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: announcements; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.announcements (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title text NOT NULL,
    body text,
    variant text DEFAULT 'info'::text NOT NULL,
    cta_label text,
    cta_url text,
    target text DEFAULT 'all'::text NOT NULL,
    target_value text,
    starts_at timestamp with time zone DEFAULT now() NOT NULL,
    ends_at timestamp with time zone,
    active boolean DEFAULT true NOT NULL,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: audit_log; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.audit_log (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    admin_id uuid NOT NULL,
    action text NOT NULL,
    target_user_id uuid,
    metadata jsonb,
    ip_address text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: bird_webhook_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.bird_webhook_events (
    id text NOT NULL,
    type text NOT NULL,
    received_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: black_recovery_emails; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.black_recovery_emails (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    email text NOT NULL,
    step text NOT NULL,
    purchase_id uuid,
    outcome text DEFAULT 'sending'::text NOT NULL,
    sent_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT black_recovery_emails_outcome_check CHECK ((outcome = ANY (ARRAY['sending'::text, 'sent'::text, 'suppressed'::text]))),
    CONSTRAINT black_recovery_emails_step_check CHECK ((step = ANY (ARRAY['1h'::text, '24h'::text])))
);


--
-- Name: case_folders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.case_folders (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    name text NOT NULL,
    color text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: cases; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.cases (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    patient_id uuid,
    title text NOT NULL,
    status text DEFAULT 'active'::text,
    chief_complaint text,
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    tags text[],
    folder_id uuid,
    consultation_date date DEFAULT CURRENT_DATE NOT NULL,
    consultation_audio_paths text[] DEFAULT '{}'::text[] NOT NULL,
    CONSTRAINT cases_status_check CHECK ((status = ANY (ARRAY['active'::text, 'closed'::text, 'archived'::text])))
);


--
-- Name: commercial_policy; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.commercial_policy (
    id text NOT NULL,
    effective_at timestamp with time zone NOT NULL,
    legacy_full_access_until timestamp with time zone NOT NULL,
    current_monthly_price_cents integer NOT NULL,
    current_yearly_price_cents integer NOT NULL,
    future_monthly_price_cents integer,
    future_yearly_price_cents integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT commercial_policy_check CHECK ((legacy_full_access_until > effective_at)),
    CONSTRAINT commercial_policy_current_monthly_price_cents_check CHECK ((current_monthly_price_cents > 0)),
    CONSTRAINT commercial_policy_current_yearly_price_cents_check CHECK ((current_yearly_price_cents > 0))
);


--
-- Name: conversations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.conversations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    agent_type text NOT NULL,
    name text NOT NULL,
    case_id uuid,
    last_message text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: courtesy_access; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.courtesy_access (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    granted_by uuid NOT NULL,
    reason text,
    expires_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    source text DEFAULT 'admin'::text NOT NULL,
    referral_id uuid
);


--
-- Name: email_send_log; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.email_send_log (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    message_id text,
    template_name text NOT NULL,
    recipient_email text NOT NULL,
    status text NOT NULL,
    error_message text,
    metadata jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT email_send_log_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'sent'::text, 'suppressed'::text, 'failed'::text, 'bounced'::text, 'complained'::text, 'dlq'::text])))
);


--
-- Name: email_send_state; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.email_send_state (
    id integer DEFAULT 1 NOT NULL,
    retry_after_until timestamp with time zone,
    batch_size integer DEFAULT 10 NOT NULL,
    send_delay_ms integer DEFAULT 200 NOT NULL,
    auth_email_ttl_minutes integer DEFAULT 15 NOT NULL,
    transactional_email_ttl_minutes integer DEFAULT 60 NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT email_send_state_id_check CHECK ((id = 1))
);


--
-- Name: email_unsubscribe_tokens; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.email_unsubscribe_tokens (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    token text NOT NULL,
    email text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    used_at timestamp with time zone
);


--
-- Name: evidences; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.evidences (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    case_id uuid,
    type text NOT NULL,
    source_type text,
    title text NOT NULL,
    content text,
    file_path text,
    file_size integer,
    metadata jsonb DEFAULT '{}'::jsonb,
    tags text[],
    origin text,
    author text,
    document_date timestamp with time zone,
    confidence_score numeric(3,2),
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT evidences_source_type_check CHECK ((source_type = ANY (ARRAY['upload'::text, 'paste'::text, 'recording'::text, 'import'::text]))),
    CONSTRAINT evidences_type_check CHECK ((type = ANY (ARRAY['pdf'::text, 'image'::text, 'text'::text, 'audio'::text, 'document'::text])))
);


--
-- Name: exam_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exam_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    case_id uuid,
    request_number text NOT NULL,
    exams jsonb DEFAULT '[]'::jsonb NOT NULL,
    clinical_indication text,
    cid_code text,
    priority text DEFAULT 'routine'::text NOT NULL,
    observations text,
    status text DEFAULT 'pending'::text NOT NULL,
    requested_date timestamp with time zone DEFAULT now() NOT NULL,
    scheduled_date timestamp with time zone,
    completed_date timestamp with time zone,
    results_url text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT exam_requests_priority_check CHECK ((priority = ANY (ARRAY['routine'::text, 'urgent'::text, 'emergency'::text]))),
    CONSTRAINT exam_requests_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'scheduled'::text, 'completed'::text, 'cancelled'::text])))
);


--
-- Name: feature_flags; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.feature_flags (
    key text NOT NULL,
    description text,
    enabled_global boolean DEFAULT false NOT NULL,
    enabled_users uuid[] DEFAULT '{}'::uuid[] NOT NULL,
    disabled_users uuid[] DEFAULT '{}'::uuid[] NOT NULL,
    rollout_pct integer DEFAULT 0 NOT NULL,
    updated_by uuid,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT feature_flags_rollout_pct_check CHECK (((rollout_pct >= 0) AND (rollout_pct <= 100)))
);


--
-- Name: intern_campaign_signups; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.intern_campaign_signups (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    campaign text DEFAULT 'internos-30'::text NOT NULL,
    full_name text NOT NULL,
    email text NOT NULL,
    phone text NOT NULL,
    medical_school text NOT NULL,
    current_period text NOT NULL,
    city text NOT NULL,
    state text NOT NULL,
    graduation_year integer NOT NULL,
    utm jsonb DEFAULT '{}'::jsonb NOT NULL,
    converted_user_id uuid,
    courtesy_granted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: leads; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.leads (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    full_name text NOT NULL,
    email text NOT NULL,
    phone text NOT NULL,
    crm text,
    crm_state text,
    source text DEFAULT 'lp3'::text NOT NULL,
    utm jsonb DEFAULT '{}'::jsonb NOT NULL,
    referrer text,
    converted_user_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: legacy_trial_invites; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.legacy_trial_invites (
    user_id uuid NOT NULL,
    email text,
    email_sent_at timestamp with time zone,
    claimed_at timestamp with time zone,
    dismissed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: login_challenges; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.login_challenges (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    device_hash text NOT NULL,
    code_hash text NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    attempts integer DEFAULT 0 NOT NULL,
    consumed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: medical_documents; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.medical_documents (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    case_id uuid,
    document_number text NOT NULL,
    document_type text NOT NULL,
    title text NOT NULL,
    content text NOT NULL,
    diagnosis text,
    cid_code text,
    validity_days integer,
    observations text,
    status text DEFAULT 'draft'::text NOT NULL,
    pdf_url text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT medical_documents_document_type_check CHECK ((document_type = ANY (ARRAY['laudo'::text, 'relatorio'::text, 'atestado'::text]))),
    CONSTRAINT medical_documents_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'issued'::text, 'cancelled'::text])))
);


--
-- Name: messages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.messages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    conversation_id uuid NOT NULL,
    role text NOT NULL,
    content text NOT NULL,
    audio_url text,
    transcription text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    CONSTRAINT messages_role_check CHECK ((role = ANY (ARRAY['user'::text, 'assistant'::text])))
);


--
-- Name: note_versions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.note_versions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    note_id uuid NOT NULL,
    title text NOT NULL,
    content text NOT NULL,
    version_number integer NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: notes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    title text DEFAULT 'Nova Nota'::text NOT NULL,
    content text DEFAULT ''::text NOT NULL,
    folder text,
    pinned boolean DEFAULT false NOT NULL,
    locked boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    folder_id uuid
);


--
-- Name: notifications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    title text NOT NULL,
    message text NOT NULL,
    type text DEFAULT 'info'::text NOT NULL,
    reference_type text,
    reference_id uuid,
    read boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: page_views; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.page_views (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    path text NOT NULL,
    referrer text,
    session_id text,
    user_agent text,
    device text,
    country text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: patient_records; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.patient_records (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    title text NOT NULL,
    content text NOT NULL,
    source_assistant text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT patient_records_content_check CHECK (((char_length(content) >= 1) AND (char_length(content) <= 50000))),
    CONSTRAINT patient_records_title_check CHECK (((char_length(title) >= 1) AND (char_length(title) <= 160)))
);


--
-- Name: patients; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.patients (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    name text NOT NULL,
    date_of_birth date,
    cpf text,
    phone text,
    email text,
    notes text,
    archived boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    clinical_tags text[] DEFAULT '{}'::text[] NOT NULL,
    allergies text,
    sex text,
    address text,
    city text,
    state text,
    postal_code text,
    CONSTRAINT patients_sex_check CHECK (((sex IS NULL) OR (sex = ANY (ARRAY['F'::text, 'M'::text]))))
);


--
-- Name: prescription_library; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.prescription_library (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    title text NOT NULL,
    indication text,
    cid_code text,
    content text DEFAULT ''::text NOT NULL,
    tags text[] DEFAULT ARRAY[]::text[],
    source text DEFAULT 'manual'::text,
    source_assistant text,
    is_favorite boolean DEFAULT false NOT NULL,
    use_count integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: prescription_templates; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.prescription_templates (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    name text NOT NULL,
    medications jsonb DEFAULT '[]'::jsonb NOT NULL,
    observations text,
    use_count integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT prescription_templates_name_check CHECK (((char_length(name) >= 1) AND (char_length(name) <= 80)))
);


--
-- Name: prescriptions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.prescriptions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    case_id uuid,
    prescription_number text NOT NULL,
    medications jsonb DEFAULT '[]'::jsonb NOT NULL,
    cid_code text,
    diagnosis text,
    validity_days integer DEFAULT 30 NOT NULL,
    observations text,
    status text DEFAULT 'draft'::text NOT NULL,
    pdf_url text,
    signed_pdf_url text,
    signature_id text,
    signature_metadata jsonb DEFAULT '{}'::jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT prescriptions_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'pending_signature'::text, 'signed'::text, 'cancelled'::text])))
);


--
-- Name: profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.profiles (
    id uuid NOT NULL,
    full_name text,
    crm text,
    specialty text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    date_of_birth date,
    crm_state text,
    graduation_year integer,
    phone text,
    cpf text,
    rqe text,
    bio text,
    address text,
    city text,
    state text,
    postal_code text,
    gender text,
    avatar_url text,
    professional_status text DEFAULT 'medico'::text NOT NULL,
    medical_school text,
    current_period text,
    clinic_name text,
    clinic_phone text,
    letterhead_logo_url text,
    CONSTRAINT check_crm_state CHECK (((crm_state IS NULL) OR (crm_state = ANY (ARRAY['AC'::text, 'AL'::text, 'AP'::text, 'AM'::text, 'BA'::text, 'CE'::text, 'DF'::text, 'ES'::text, 'GO'::text, 'MA'::text, 'MT'::text, 'MS'::text, 'MG'::text, 'PA'::text, 'PB'::text, 'PR'::text, 'PE'::text, 'PI'::text, 'RJ'::text, 'RN'::text, 'RS'::text, 'RO'::text, 'RR'::text, 'SC'::text, 'SP'::text, 'SE'::text, 'TO'::text])))),
    CONSTRAINT check_graduation_year CHECK (((graduation_year IS NULL) OR ((graduation_year >= 1950) AND ((graduation_year)::numeric <= (EXTRACT(year FROM CURRENT_DATE) + (
CASE
    WHEN (professional_status = 'interno'::text) THEN 10
    ELSE 0
END)::numeric))))),
    CONSTRAINT profiles_gender_check CHECK ((gender = ANY (ARRAY['M'::text, 'F'::text, 'Outro'::text])))
);


--
-- Name: prompt_library_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.prompt_library_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    author_id uuid NOT NULL,
    kind text NOT NULL,
    title text NOT NULL,
    description text DEFAULT ''::text NOT NULL,
    content text NOT NULL,
    category text DEFAULT 'outros'::text NOT NULL,
    model text,
    author_name text DEFAULT ''::text NOT NULL,
    author_specialty text DEFAULT ''::text NOT NULL,
    rating_avg numeric(3,2) DEFAULT 0 NOT NULL,
    rating_count integer DEFAULT 0 NOT NULL,
    use_count integer DEFAULT 0 NOT NULL,
    hidden boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT prompt_library_items_content_check CHECK (((char_length(btrim(content)) >= 20) AND (char_length(btrim(content)) <= 40000))),
    CONSTRAINT prompt_library_items_description_check CHECK ((char_length(description) <= 300)),
    CONSTRAINT prompt_library_items_kind_check CHECK ((kind = ANY (ARRAY['assistant'::text, 'prompt'::text]))),
    CONSTRAINT prompt_library_items_title_check CHECK (((char_length(btrim(title)) >= 3) AND (char_length(btrim(title)) <= 80)))
);


--
-- Name: prompt_library_ratings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.prompt_library_ratings (
    item_id uuid NOT NULL,
    user_id uuid NOT NULL,
    stars smallint NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT prompt_library_ratings_stars_check CHECK (((stars >= 1) AND (stars <= 5)))
);


--
-- Name: rate_limits; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.rate_limits (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    function_name text NOT NULL,
    request_count integer DEFAULT 1,
    window_start timestamp with time zone DEFAULT now(),
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    fingerprint text
);


--
-- Name: referral_codes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.referral_codes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    code text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: referral_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.referral_settings (
    id integer DEFAULT 1 NOT NULL,
    active boolean DEFAULT true NOT NULL,
    referred_discount_percent integer DEFAULT 50 NOT NULL,
    referred_stripe_coupon text DEFAULT 'XzP9db0s'::text NOT NULL,
    referrer_reward_days integer DEFAULT 30 NOT NULL,
    require_crm boolean DEFAULT true NOT NULL,
    updated_by uuid,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    max_rewards_per_referrer integer DEFAULT 3 NOT NULL,
    lead_reward_enabled boolean DEFAULT true NOT NULL,
    block_existing_referrers boolean DEFAULT true NOT NULL,
    CONSTRAINT referral_settings_singleton CHECK ((id = 1))
);


--
-- Name: referrals; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.referrals (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    referrer_id uuid NOT NULL,
    referred_user_id uuid,
    referred_email text,
    referred_crm text,
    code text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    reward_credit_days integer DEFAULT 30,
    reward_applied_at timestamp with time zone,
    blocked_reason text,
    ip_address text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    reward_type text
);


--
-- Name: security_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.security_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    ip_address text,
    fingerprint text,
    function_name text NOT NULL,
    event_type text DEFAULT 'prompt_extraction_attempt'::text NOT NULL,
    pattern_matched text,
    excerpt text,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: stripe_one_time_purchases; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.stripe_one_time_purchases (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    checkout_session_id text NOT NULL,
    payment_intent_id text,
    stripe_customer_id text,
    user_id uuid,
    email text,
    plan text DEFAULT 'pro_completo_yearly'::text NOT NULL,
    amount_cents integer,
    currency text,
    status text DEFAULT 'paid'::text NOT NULL,
    paid_at timestamp with time zone,
    access_start timestamp with time zone,
    access_end timestamp with time zone,
    last_event_id text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    payment_category text DEFAULT 'annual_one_time'::text NOT NULL,
    access_period text,
    payment_method text DEFAULT 'unknown'::text NOT NULL,
    checkout_status text DEFAULT 'completed'::text NOT NULL,
    acquisition_source text,
    campaign text,
    utm_source text,
    utm_campaign text,
    recovery_status text DEFAULT 'not_needed'::text NOT NULL,
    recovery_updated_at timestamp with time zone,
    recovery_updated_by uuid,
    recovered_from_purchase_id uuid,
    recovery_url text,
    boleto_voucher_url text,
    boleto_expires_at timestamp with time zone,
    boleto_reminders_sent text[] DEFAULT '{}'::text[] NOT NULL,
    replaced_subscription_ids text[] DEFAULT '{}'::text[] NOT NULL,
    CONSTRAINT stripe_one_time_purchases_access_period_check CHECK (((access_period IS NULL) OR (access_period = ANY (ARRAY['monthly_30d'::text, 'annual_12m'::text])))),
    CONSTRAINT stripe_one_time_purchases_checkout_status_check CHECK ((checkout_status = ANY (ARRAY['started'::text, 'completed'::text, 'expired'::text]))),
    CONSTRAINT stripe_one_time_purchases_payment_category_check CHECK ((payment_category = ANY (ARRAY['recurring_card_monthly'::text, 'pix_monthly_one_time'::text, 'annual_one_time'::text]))),
    CONSTRAINT stripe_one_time_purchases_payment_method_check CHECK ((payment_method = ANY (ARRAY['card'::text, 'pix'::text, 'boleto'::text, 'unknown'::text]))),
    CONSTRAINT stripe_one_time_purchases_recovery_status_check CHECK ((recovery_status = ANY (ARRAY['not_needed'::text, 'eligible'::text, 'contacted'::text, 'recovered'::text, 'dismissed'::text])))
);


--
-- Name: stripe_subscriptions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.stripe_subscriptions (
    stripe_subscription_id text NOT NULL,
    stripe_customer_id text NOT NULL,
    user_id uuid,
    status text NOT NULL,
    price_id text,
    product_id text,
    current_period_end timestamp with time zone,
    cancel_at_period_end boolean DEFAULT false NOT NULL,
    past_due_since timestamp with time zone,
    last_payment_failed_at timestamp with time zone,
    last_payment_succeeded_at timestamp with time zone,
    last_event_id text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    current_period_start timestamp with time zone,
    canceled_at timestamp with time zone,
    billing_interval text,
    currency text,
    monthly_amount_cents integer,
    synced_at timestamp with time zone
);


--
-- Name: stripe_webhook_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.stripe_webhook_events (
    stripe_event_id text NOT NULL,
    event_type text NOT NULL,
    status text NOT NULL,
    attempts integer DEFAULT 0 NOT NULL,
    last_error text,
    processed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT stripe_webhook_events_attempts_check CHECK ((attempts >= 0)),
    CONSTRAINT stripe_webhook_events_status_check CHECK ((status = ANY (ARRAY['processing'::text, 'processed'::text, 'failed'::text])))
);


--
-- Name: studio_assistants; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.studio_assistants (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid DEFAULT auth.uid() NOT NULL,
    name text NOT NULL,
    instructions text DEFAULT ''::text NOT NULL,
    model text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT studio_assistants_instructions_check CHECK ((char_length(instructions) <= 40000)),
    CONSTRAINT studio_assistants_name_check CHECK (((char_length(name) >= 1) AND (char_length(name) <= 120)))
);


--
-- Name: studio_threads; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.studio_threads (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid DEFAULT auth.uid() NOT NULL,
    title text DEFAULT 'Nova conversa'::text NOT NULL,
    model text NOT NULL,
    assistant_id uuid,
    messages jsonb DEFAULT '[]'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT studio_threads_messages_check CHECK ((jsonb_typeof(messages) = 'array'::text)),
    CONSTRAINT studio_threads_title_check CHECK ((char_length(title) <= 200))
);


--
-- Name: support_messages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.support_messages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    ticket_id uuid NOT NULL,
    sender_type text NOT NULL,
    sender_id uuid,
    content text NOT NULL,
    read_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: support_tickets; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.support_tickets (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    subject text NOT NULL,
    status text DEFAULT 'open'::text NOT NULL,
    priority text DEFAULT 'normal'::text NOT NULL,
    assigned_to uuid,
    ai_context_snapshot jsonb,
    last_message_at timestamp with time zone DEFAULT now() NOT NULL,
    resolved_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    category text DEFAULT 'geral'::text NOT NULL,
    first_response_at timestamp with time zone
);


--
-- Name: suppressed_emails; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.suppressed_emails (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    email text NOT NULL,
    reason text NOT NULL,
    metadata jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT suppressed_emails_reason_check CHECK ((reason = ANY (ARRAY['unsubscribe'::text, 'bounce'::text, 'complaint'::text])))
);


--
-- Name: trusted_devices; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.trusted_devices (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    device_hash text NOT NULL,
    label text,
    last_used_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone DEFAULT (now() + '30 days'::interval) NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: user_access; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_access (
    user_id uuid NOT NULL,
    trial_started_at timestamp with time zone NOT NULL,
    trial_ends_at timestamp with time zone NOT NULL,
    trial_source text DEFAULT 'signup'::text NOT NULL,
    trial_consumed_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    paid_access_until timestamp with time zone,
    CONSTRAINT user_access_check CHECK ((trial_ends_at > trial_started_at)),
    CONSTRAINT user_access_trial_source_check CHECK ((trial_source = ANY (ARRAY['signup'::text, 'migration'::text])))
);


--
-- Name: user_feedback; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_feedback (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    assistant text,
    rating integer NOT NULL,
    comment text,
    session_id text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT user_feedback_rating_check CHECK (((rating >= 1) AND (rating <= 5)))
);


--
-- Name: user_lifecycle_email_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_lifecycle_email_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    event_type text NOT NULL,
    claimed_at timestamp with time zone DEFAULT now() NOT NULL,
    sent_at timestamp with time zone,
    attempts integer DEFAULT 0 NOT NULL,
    last_error text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: user_onboarding; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_onboarding (
    user_id uuid NOT NULL,
    completed_at timestamp with time zone,
    primary_path text,
    recommended_tools text[] DEFAULT '{}'::text[] NOT NULL,
    routine_pain text,
    work_setting text,
    primary_goal text,
    answers jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    routine_pains text[] DEFAULT '{}'::text[] NOT NULL,
    work_settings text[] DEFAULT '{}'::text[] NOT NULL,
    primary_goals text[] DEFAULT '{}'::text[] NOT NULL,
    CONSTRAINT user_onboarding_primary_path_check CHECK ((primary_path = ANY (ARRAY['documentation'::text, 'copilot'::text, 'workflow'::text])))
);


--
-- Name: user_roles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_roles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    role public.app_role NOT NULL,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: vault_files; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.vault_files (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    folder_id uuid,
    name text NOT NULL,
    storage_path text NOT NULL,
    mime_type text,
    size_bytes bigint,
    pinned boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: vault_folders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.vault_folders (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    name text NOT NULL,
    color text DEFAULT 'green'::text NOT NULL,
    is_favorite boolean DEFAULT false NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: ward_admissions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ward_admissions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    bed_id uuid,
    unit_id uuid,
    patient_name text NOT NULL,
    date_of_birth date,
    record_number text,
    admitted_on date DEFAULT CURRENT_DATE NOT NULL,
    main_diagnosis text,
    comorbidities text,
    notes text,
    status text DEFAULT 'active'::text NOT NULL,
    discharged_on date,
    discharge_summary text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: ward_beds; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ward_beds (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    unit_id uuid NOT NULL,
    label text NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: ward_movements; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ward_movements (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    admission_id uuid NOT NULL,
    from_bed_id uuid,
    to_bed_id uuid,
    from_label text,
    to_label text,
    reason text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: ward_round_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ward_round_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    session_id uuid NOT NULL,
    admission_id uuid,
    bed_label text,
    patient_label text,
    round_date date DEFAULT CURRENT_DATE NOT NULL,
    topics jsonb DEFAULT '{}'::jsonb NOT NULL,
    content text DEFAULT ''::text NOT NULL,
    applied_to_round_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    goal text DEFAULT ''::text NOT NULL,
    alerts jsonb DEFAULT '[]'::jsonb NOT NULL,
    tasks jsonb DEFAULT '[]'::jsonb NOT NULL,
    safety jsonb DEFAULT '{}'::jsonb NOT NULL,
    evidence jsonb DEFAULT '{}'::jsonb NOT NULL,
    resolved jsonb DEFAULT '[]'::jsonb NOT NULL,
    unit_label text,
    approved_at timestamp with time zone
);


--
-- Name: ward_round_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ward_round_sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    unit_id uuid,
    unit_name text,
    round_date date DEFAULT CURRENT_DATE NOT NULL,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    ended_at timestamp with time zone,
    duration_seconds integer DEFAULT 0 NOT NULL,
    status text DEFAULT 'recording'::text NOT NULL,
    transcript text DEFAULT ''::text NOT NULL,
    part_transcripts jsonb DEFAULT '[]'::jsonb NOT NULL,
    audio_paths text[] DEFAULT '{}'::text[] NOT NULL,
    consent_confirmed_at timestamp with time zone DEFAULT now() NOT NULL,
    error_message text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    unit_ids uuid[] DEFAULT '{}'::uuid[] NOT NULL,
    plan jsonb DEFAULT '[]'::jsonb NOT NULL,
    team jsonb DEFAULT '[]'::jsonb NOT NULL,
    marks jsonb DEFAULT '[]'::jsonb NOT NULL,
    speakers jsonb DEFAULT '{}'::jsonb NOT NULL,
    source text DEFAULT 'live'::text NOT NULL,
    audio_expires_at timestamp with time zone DEFAULT (now() + '30 days'::interval),
    audio_purged_at timestamp with time zone
);


--
-- Name: ward_rounds; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ward_rounds (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    admission_id uuid NOT NULL,
    round_date date DEFAULT CURRENT_DATE NOT NULL,
    content text DEFAULT ''::text NOT NULL,
    status text DEFAULT 'draft'::text NOT NULL,
    origin text DEFAULT 'manual'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: ward_units; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ward_units (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    name text NOT NULL,
    kind text DEFAULT 'enfermaria'::text NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: whatsapp_opt_outs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.whatsapp_opt_outs (
    phone_e164 text NOT NULL,
    source text DEFAULT 'reply'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT whatsapp_opt_outs_source_check CHECK ((source = ANY (ARRAY['reply'::text, 'admin'::text, 'bird_suppression'::text])))
);


--
-- Name: whatsapp_recovery_contacts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.whatsapp_recovery_contacts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    phone_e164 text NOT NULL,
    segment text NOT NULL,
    status text DEFAULT 'active'::text NOT NULL,
    last_step smallint DEFAULT 0 NOT NULL,
    last_sent_at timestamp with time zone,
    last_inbound_at timestamp with time zone,
    last_inbound_text text,
    entered_at timestamp with time zone DEFAULT now() NOT NULL,
    closed_at timestamp with time zone,
    converted_at timestamp with time zone,
    note text,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT whatsapp_recovery_contacts_last_step_check CHECK (((last_step >= 0) AND (last_step <= 3))),
    CONSTRAINT whatsapp_recovery_contacts_segment_check CHECK ((segment = ANY (ARRAY['trial_expired'::text, 'ex_subscriber'::text]))),
    CONSTRAINT whatsapp_recovery_contacts_status_check CHECK ((status = ANY (ARRAY['active'::text, 'replied'::text, 'converted'::text, 'opted_out'::text, 'finished'::text, 'failed'::text, 'paused'::text])))
);


--
-- Name: whatsapp_recovery_messages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.whatsapp_recovery_messages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    contact_id uuid NOT NULL,
    step smallint NOT NULL,
    template_slug text NOT NULL,
    bird_message_id text,
    status text DEFAULT 'sending'::text NOT NULL,
    error_code text,
    error_message text,
    triggered_by text DEFAULT 'auto'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    sent_at timestamp with time zone,
    delivered_at timestamp with time zone,
    read_at timestamp with time zone,
    CONSTRAINT whatsapp_recovery_messages_status_check CHECK ((status = ANY (ARRAY['sending'::text, 'accepted'::text, 'sent'::text, 'delivered'::text, 'read'::text, 'failed'::text]))),
    CONSTRAINT whatsapp_recovery_messages_step_check CHECK (((step >= 1) AND (step <= 3))),
    CONSTRAINT whatsapp_recovery_messages_triggered_by_check CHECK ((triggered_by = ANY (ARRAY['auto'::text, 'manual'::text])))
);


--
-- Name: active_sessions active_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.active_sessions
    ADD CONSTRAINT active_sessions_pkey PRIMARY KEY (user_id);


--
-- Name: admin_notification_prefs admin_notification_prefs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_notification_prefs
    ADD CONSTRAINT admin_notification_prefs_pkey PRIMARY KEY (user_id);


--
-- Name: admin_notification_reads admin_notification_reads_notification_id_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_notification_reads
    ADD CONSTRAINT admin_notification_reads_notification_id_user_id_key UNIQUE (notification_id, user_id);


--
-- Name: admin_notification_reads admin_notification_reads_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_notification_reads
    ADD CONSTRAINT admin_notification_reads_pkey PRIMARY KEY (id);


--
-- Name: admin_notifications admin_notifications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_notifications
    ADD CONSTRAINT admin_notifications_pkey PRIMARY KEY (id);


--
-- Name: ai_usage_logs ai_usage_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_usage_logs
    ADD CONSTRAINT ai_usage_logs_pkey PRIMARY KEY (id);


--
-- Name: announcements announcements_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.announcements
    ADD CONSTRAINT announcements_pkey PRIMARY KEY (id);


--
-- Name: audit_log audit_log_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_log
    ADD CONSTRAINT audit_log_pkey PRIMARY KEY (id);


--
-- Name: bird_webhook_events bird_webhook_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bird_webhook_events
    ADD CONSTRAINT bird_webhook_events_pkey PRIMARY KEY (id);


--
-- Name: black_recovery_emails black_recovery_emails_email_step_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.black_recovery_emails
    ADD CONSTRAINT black_recovery_emails_email_step_key UNIQUE (email, step);


--
-- Name: black_recovery_emails black_recovery_emails_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.black_recovery_emails
    ADD CONSTRAINT black_recovery_emails_pkey PRIMARY KEY (id);


--
-- Name: case_folders case_folders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.case_folders
    ADD CONSTRAINT case_folders_pkey PRIMARY KEY (id);


--
-- Name: case_folders case_folders_user_id_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.case_folders
    ADD CONSTRAINT case_folders_user_id_name_key UNIQUE (user_id, name);


--
-- Name: cases cases_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cases
    ADD CONSTRAINT cases_pkey PRIMARY KEY (id);


--
-- Name: commercial_policy commercial_policy_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.commercial_policy
    ADD CONSTRAINT commercial_policy_pkey PRIMARY KEY (id);


--
-- Name: conversations conversations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.conversations
    ADD CONSTRAINT conversations_pkey PRIMARY KEY (id);


--
-- Name: courtesy_access courtesy_access_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.courtesy_access
    ADD CONSTRAINT courtesy_access_pkey PRIMARY KEY (id);


--
-- Name: courtesy_access courtesy_access_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.courtesy_access
    ADD CONSTRAINT courtesy_access_user_id_key UNIQUE (user_id);


--
-- Name: email_send_log email_send_log_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.email_send_log
    ADD CONSTRAINT email_send_log_pkey PRIMARY KEY (id);


--
-- Name: email_send_state email_send_state_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.email_send_state
    ADD CONSTRAINT email_send_state_pkey PRIMARY KEY (id);


--
-- Name: email_unsubscribe_tokens email_unsubscribe_tokens_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.email_unsubscribe_tokens
    ADD CONSTRAINT email_unsubscribe_tokens_email_key UNIQUE (email);


--
-- Name: email_unsubscribe_tokens email_unsubscribe_tokens_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.email_unsubscribe_tokens
    ADD CONSTRAINT email_unsubscribe_tokens_pkey PRIMARY KEY (id);


--
-- Name: email_unsubscribe_tokens email_unsubscribe_tokens_token_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.email_unsubscribe_tokens
    ADD CONSTRAINT email_unsubscribe_tokens_token_key UNIQUE (token);


--
-- Name: evidences evidences_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evidences
    ADD CONSTRAINT evidences_pkey PRIMARY KEY (id);


--
-- Name: exam_requests exam_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_requests
    ADD CONSTRAINT exam_requests_pkey PRIMARY KEY (id);


--
-- Name: exam_requests exam_requests_request_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_requests
    ADD CONSTRAINT exam_requests_request_number_key UNIQUE (request_number);


--
-- Name: feature_flags feature_flags_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.feature_flags
    ADD CONSTRAINT feature_flags_pkey PRIMARY KEY (key);


--
-- Name: intern_campaign_signups intern_campaign_signups_campaign_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.intern_campaign_signups
    ADD CONSTRAINT intern_campaign_signups_campaign_email_key UNIQUE (campaign, email);


--
-- Name: intern_campaign_signups intern_campaign_signups_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.intern_campaign_signups
    ADD CONSTRAINT intern_campaign_signups_pkey PRIMARY KEY (id);


--
-- Name: leads leads_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.leads
    ADD CONSTRAINT leads_pkey PRIMARY KEY (id);


--
-- Name: legacy_trial_invites legacy_trial_invites_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.legacy_trial_invites
    ADD CONSTRAINT legacy_trial_invites_pkey PRIMARY KEY (user_id);


--
-- Name: login_challenges login_challenges_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.login_challenges
    ADD CONSTRAINT login_challenges_pkey PRIMARY KEY (id);


--
-- Name: medical_documents medical_documents_document_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.medical_documents
    ADD CONSTRAINT medical_documents_document_number_key UNIQUE (document_number);


--
-- Name: medical_documents medical_documents_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.medical_documents
    ADD CONSTRAINT medical_documents_pkey PRIMARY KEY (id);


--
-- Name: messages messages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.messages
    ADD CONSTRAINT messages_pkey PRIMARY KEY (id);


--
-- Name: note_versions note_versions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.note_versions
    ADD CONSTRAINT note_versions_pkey PRIMARY KEY (id);


--
-- Name: notes notes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notes
    ADD CONSTRAINT notes_pkey PRIMARY KEY (id);


--
-- Name: notifications notifications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_pkey PRIMARY KEY (id);


--
-- Name: page_views page_views_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.page_views
    ADD CONSTRAINT page_views_pkey PRIMARY KEY (id);


--
-- Name: patient_records patient_records_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_records
    ADD CONSTRAINT patient_records_pkey PRIMARY KEY (id);


--
-- Name: patients patients_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patients
    ADD CONSTRAINT patients_pkey PRIMARY KEY (id);


--
-- Name: prescription_library prescription_library_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescription_library
    ADD CONSTRAINT prescription_library_pkey PRIMARY KEY (id);


--
-- Name: prescription_templates prescription_templates_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescription_templates
    ADD CONSTRAINT prescription_templates_pkey PRIMARY KEY (id);


--
-- Name: prescriptions prescriptions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescriptions
    ADD CONSTRAINT prescriptions_pkey PRIMARY KEY (id);


--
-- Name: prescriptions prescriptions_prescription_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescriptions
    ADD CONSTRAINT prescriptions_prescription_number_key UNIQUE (prescription_number);


--
-- Name: profiles profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_pkey PRIMARY KEY (id);


--
-- Name: prompt_library_items prompt_library_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prompt_library_items
    ADD CONSTRAINT prompt_library_items_pkey PRIMARY KEY (id);


--
-- Name: prompt_library_ratings prompt_library_ratings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prompt_library_ratings
    ADD CONSTRAINT prompt_library_ratings_pkey PRIMARY KEY (item_id, user_id);


--
-- Name: rate_limits rate_limits_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rate_limits
    ADD CONSTRAINT rate_limits_pkey PRIMARY KEY (id);


--
-- Name: rate_limits rate_limits_user_id_function_name_window_start_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rate_limits
    ADD CONSTRAINT rate_limits_user_id_function_name_window_start_key UNIQUE (user_id, function_name, window_start);


--
-- Name: referral_codes referral_codes_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referral_codes
    ADD CONSTRAINT referral_codes_code_key UNIQUE (code);


--
-- Name: referral_codes referral_codes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referral_codes
    ADD CONSTRAINT referral_codes_pkey PRIMARY KEY (id);


--
-- Name: referral_codes referral_codes_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referral_codes
    ADD CONSTRAINT referral_codes_user_id_key UNIQUE (user_id);


--
-- Name: referral_settings referral_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referral_settings
    ADD CONSTRAINT referral_settings_pkey PRIMARY KEY (id);


--
-- Name: referrals referrals_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referrals
    ADD CONSTRAINT referrals_pkey PRIMARY KEY (id);


--
-- Name: security_events security_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.security_events
    ADD CONSTRAINT security_events_pkey PRIMARY KEY (id);


--
-- Name: stripe_one_time_purchases stripe_one_time_purchases_checkout_session_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.stripe_one_time_purchases
    ADD CONSTRAINT stripe_one_time_purchases_checkout_session_id_key UNIQUE (checkout_session_id);


--
-- Name: stripe_one_time_purchases stripe_one_time_purchases_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.stripe_one_time_purchases
    ADD CONSTRAINT stripe_one_time_purchases_pkey PRIMARY KEY (id);


--
-- Name: stripe_subscriptions stripe_subscriptions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.stripe_subscriptions
    ADD CONSTRAINT stripe_subscriptions_pkey PRIMARY KEY (stripe_subscription_id);


--
-- Name: stripe_webhook_events stripe_webhook_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.stripe_webhook_events
    ADD CONSTRAINT stripe_webhook_events_pkey PRIMARY KEY (stripe_event_id);


--
-- Name: studio_assistants studio_assistants_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.studio_assistants
    ADD CONSTRAINT studio_assistants_pkey PRIMARY KEY (id);


--
-- Name: studio_threads studio_threads_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.studio_threads
    ADD CONSTRAINT studio_threads_pkey PRIMARY KEY (id);


--
-- Name: support_messages support_messages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.support_messages
    ADD CONSTRAINT support_messages_pkey PRIMARY KEY (id);


--
-- Name: support_tickets support_tickets_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.support_tickets
    ADD CONSTRAINT support_tickets_pkey PRIMARY KEY (id);


--
-- Name: suppressed_emails suppressed_emails_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.suppressed_emails
    ADD CONSTRAINT suppressed_emails_email_key UNIQUE (email);


--
-- Name: suppressed_emails suppressed_emails_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.suppressed_emails
    ADD CONSTRAINT suppressed_emails_pkey PRIMARY KEY (id);


--
-- Name: trusted_devices trusted_devices_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.trusted_devices
    ADD CONSTRAINT trusted_devices_pkey PRIMARY KEY (id);


--
-- Name: trusted_devices trusted_devices_user_id_device_hash_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.trusted_devices
    ADD CONSTRAINT trusted_devices_user_id_device_hash_key UNIQUE (user_id, device_hash);


--
-- Name: user_access user_access_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_access
    ADD CONSTRAINT user_access_pkey PRIMARY KEY (user_id);


--
-- Name: user_feedback user_feedback_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_feedback
    ADD CONSTRAINT user_feedback_pkey PRIMARY KEY (id);


--
-- Name: user_lifecycle_email_events user_lifecycle_email_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_lifecycle_email_events
    ADD CONSTRAINT user_lifecycle_email_events_pkey PRIMARY KEY (id);


--
-- Name: user_lifecycle_email_events user_lifecycle_email_events_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_lifecycle_email_events
    ADD CONSTRAINT user_lifecycle_email_events_unique UNIQUE (user_id, event_type);


--
-- Name: user_onboarding user_onboarding_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_onboarding
    ADD CONSTRAINT user_onboarding_pkey PRIMARY KEY (user_id);


--
-- Name: user_roles user_roles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_pkey PRIMARY KEY (id);


--
-- Name: user_roles user_roles_user_id_role_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_user_id_role_key UNIQUE (user_id, role);


--
-- Name: vault_files vault_files_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vault_files
    ADD CONSTRAINT vault_files_pkey PRIMARY KEY (id);


--
-- Name: vault_folders vault_folders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vault_folders
    ADD CONSTRAINT vault_folders_pkey PRIMARY KEY (id);


--
-- Name: ward_admissions ward_admissions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ward_admissions
    ADD CONSTRAINT ward_admissions_pkey PRIMARY KEY (id);


--
-- Name: ward_beds ward_beds_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ward_beds
    ADD CONSTRAINT ward_beds_pkey PRIMARY KEY (id);


--
-- Name: ward_movements ward_movements_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ward_movements
    ADD CONSTRAINT ward_movements_pkey PRIMARY KEY (id);


--
-- Name: ward_round_items ward_round_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ward_round_items
    ADD CONSTRAINT ward_round_items_pkey PRIMARY KEY (id);


--
-- Name: ward_round_sessions ward_round_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ward_round_sessions
    ADD CONSTRAINT ward_round_sessions_pkey PRIMARY KEY (id);


--
-- Name: ward_rounds ward_rounds_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ward_rounds
    ADD CONSTRAINT ward_rounds_pkey PRIMARY KEY (id);


--
-- Name: ward_units ward_units_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ward_units
    ADD CONSTRAINT ward_units_pkey PRIMARY KEY (id);


--
-- Name: whatsapp_opt_outs whatsapp_opt_outs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.whatsapp_opt_outs
    ADD CONSTRAINT whatsapp_opt_outs_pkey PRIMARY KEY (phone_e164);


--
-- Name: whatsapp_recovery_contacts whatsapp_recovery_contacts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.whatsapp_recovery_contacts
    ADD CONSTRAINT whatsapp_recovery_contacts_pkey PRIMARY KEY (id);


--
-- Name: whatsapp_recovery_contacts whatsapp_recovery_contacts_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.whatsapp_recovery_contacts
    ADD CONSTRAINT whatsapp_recovery_contacts_user_id_key UNIQUE (user_id);


--
-- Name: whatsapp_recovery_messages whatsapp_recovery_messages_bird_message_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.whatsapp_recovery_messages
    ADD CONSTRAINT whatsapp_recovery_messages_bird_message_id_key UNIQUE (bird_message_id);


--
-- Name: whatsapp_recovery_messages whatsapp_recovery_messages_contact_id_step_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.whatsapp_recovery_messages
    ADD CONSTRAINT whatsapp_recovery_messages_contact_id_step_key UNIQUE (contact_id, step);


--
-- Name: whatsapp_recovery_messages whatsapp_recovery_messages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.whatsapp_recovery_messages
    ADD CONSTRAINT whatsapp_recovery_messages_pkey PRIMARY KEY (id);


--
-- Name: cases_consultation_date_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX cases_consultation_date_idx ON public.cases USING btree (consultation_date DESC);


--
-- Name: cases_folder_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX cases_folder_id_idx ON public.cases USING btree (folder_id);


--
-- Name: idx_admin_notifications_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_admin_notifications_created_at ON public.admin_notifications USING btree (created_at DESC);


--
-- Name: idx_ai_usage_assistant; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ai_usage_assistant ON public.ai_usage_logs USING btree (assistant, created_at DESC);


--
-- Name: idx_ai_usage_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ai_usage_created ON public.ai_usage_logs USING btree (created_at DESC);


--
-- Name: idx_ai_usage_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ai_usage_user ON public.ai_usage_logs USING btree (user_id, created_at DESC);


--
-- Name: idx_audit_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_audit_created ON public.audit_log USING btree (created_at DESC);


--
-- Name: idx_cases_notes_search; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_cases_notes_search ON public.cases USING gin (to_tsvector('portuguese'::regconfig, notes));


--
-- Name: idx_cases_title_search; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_cases_title_search ON public.cases USING gin (to_tsvector('portuguese'::regconfig, title));


--
-- Name: idx_conversations_agent_type; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_conversations_agent_type ON public.conversations USING btree (agent_type);


--
-- Name: idx_conversations_updated_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_conversations_updated_at ON public.conversations USING btree (updated_at DESC);


--
-- Name: idx_conversations_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_conversations_user_id ON public.conversations USING btree (user_id);


--
-- Name: idx_courtesy_access_expires_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_courtesy_access_expires_at ON public.courtesy_access USING btree (expires_at) WHERE (expires_at IS NOT NULL);


--
-- Name: idx_courtesy_access_source; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_courtesy_access_source ON public.courtesy_access USING btree (source);


--
-- Name: idx_courtesy_access_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_courtesy_access_user_id ON public.courtesy_access USING btree (user_id);


--
-- Name: idx_email_send_log_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_email_send_log_created ON public.email_send_log USING btree (created_at DESC);


--
-- Name: idx_email_send_log_message; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_email_send_log_message ON public.email_send_log USING btree (message_id);


--
-- Name: idx_email_send_log_message_sent_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_email_send_log_message_sent_unique ON public.email_send_log USING btree (message_id) WHERE (status = 'sent'::text);


--
-- Name: idx_email_send_log_recipient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_email_send_log_recipient ON public.email_send_log USING btree (recipient_email);


--
-- Name: idx_evidences_content_search; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_evidences_content_search ON public.evidences USING gin (to_tsvector('portuguese'::regconfig, content));


--
-- Name: idx_exam_requests_patient_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exam_requests_patient_id ON public.exam_requests USING btree (patient_id);


--
-- Name: idx_exam_requests_priority; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exam_requests_priority ON public.exam_requests USING btree (priority);


--
-- Name: idx_exam_requests_requested_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exam_requests_requested_date ON public.exam_requests USING btree (requested_date DESC);


--
-- Name: idx_exam_requests_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exam_requests_status ON public.exam_requests USING btree (status);


--
-- Name: idx_exam_requests_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exam_requests_user_id ON public.exam_requests USING btree (user_id);


--
-- Name: idx_medical_documents_document_type; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_medical_documents_document_type ON public.medical_documents USING btree (document_type);


--
-- Name: idx_medical_documents_patient_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_medical_documents_patient_id ON public.medical_documents USING btree (patient_id);


--
-- Name: idx_medical_documents_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_medical_documents_status ON public.medical_documents USING btree (status);


--
-- Name: idx_medical_documents_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_medical_documents_user_id ON public.medical_documents USING btree (user_id);


--
-- Name: idx_messages_conversation_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_messages_conversation_id ON public.messages USING btree (conversation_id);


--
-- Name: idx_messages_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_messages_created_at ON public.messages USING btree (created_at);


--
-- Name: idx_note_versions_note_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_note_versions_note_id ON public.note_versions USING btree (note_id, version_number DESC);


--
-- Name: idx_notes_folder; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notes_folder ON public.notes USING btree (folder_id);


--
-- Name: idx_notes_pinned; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notes_pinned ON public.notes USING btree (pinned, updated_at DESC);


--
-- Name: idx_notes_updated_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notes_updated_at ON public.notes USING btree (updated_at DESC);


--
-- Name: idx_notes_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notes_user_id ON public.notes USING btree (user_id);


--
-- Name: idx_notifications_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notifications_created_at ON public.notifications USING btree (created_at DESC);


--
-- Name: idx_notifications_user_id_read; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notifications_user_id_read ON public.notifications USING btree (user_id, read);


--
-- Name: idx_page_views_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_page_views_created_at ON public.page_views USING btree (created_at DESC);


--
-- Name: idx_page_views_path; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_page_views_path ON public.page_views USING btree (path);


--
-- Name: idx_patients_name_search; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patients_name_search ON public.patients USING gin (to_tsvector('portuguese'::regconfig, name));


--
-- Name: idx_prescription_library_tags; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_prescription_library_tags ON public.prescription_library USING gin (tags);


--
-- Name: idx_prescription_library_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_prescription_library_user ON public.prescription_library USING btree (user_id, updated_at DESC);


--
-- Name: idx_prescriptions_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_prescriptions_created_at ON public.prescriptions USING btree (created_at DESC);


--
-- Name: idx_prescriptions_patient_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_prescriptions_patient_id ON public.prescriptions USING btree (patient_id);


--
-- Name: idx_prescriptions_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_prescriptions_status ON public.prescriptions USING btree (status);


--
-- Name: idx_prescriptions_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_prescriptions_user_id ON public.prescriptions USING btree (user_id);


--
-- Name: idx_rate_limits_fingerprint; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rate_limits_fingerprint ON public.rate_limits USING btree (fingerprint);


--
-- Name: idx_rate_limits_user_function; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rate_limits_user_function ON public.rate_limits USING btree (user_id, function_name, window_start);


--
-- Name: idx_rate_limits_user_function_fingerprint; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rate_limits_user_function_fingerprint ON public.rate_limits USING btree (user_id, function_name, fingerprint);


--
-- Name: idx_referral_codes_code; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_referral_codes_code ON public.referral_codes USING btree (code);


--
-- Name: idx_referrals_referred_crm; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_referrals_referred_crm ON public.referrals USING btree (referred_crm) WHERE (referred_crm IS NOT NULL);


--
-- Name: idx_referrals_referred_user; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_referrals_referred_user ON public.referrals USING btree (referred_user_id) WHERE (referred_user_id IS NOT NULL);


--
-- Name: idx_referrals_referrer; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_referrals_referrer ON public.referrals USING btree (referrer_id);


--
-- Name: idx_referrals_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_referrals_status ON public.referrals USING btree (status);


--
-- Name: idx_security_events_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_security_events_created_at ON public.security_events USING btree (created_at DESC);


--
-- Name: idx_security_events_function_name; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_security_events_function_name ON public.security_events USING btree (function_name);


--
-- Name: idx_security_events_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_security_events_user_id ON public.security_events USING btree (user_id);


--
-- Name: idx_stripe_subscriptions_customer_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_stripe_subscriptions_customer_id ON public.stripe_subscriptions USING btree (stripe_customer_id);


--
-- Name: idx_stripe_subscriptions_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_stripe_subscriptions_status ON public.stripe_subscriptions USING btree (status);


--
-- Name: idx_stripe_subscriptions_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_stripe_subscriptions_user_id ON public.stripe_subscriptions USING btree (user_id);


--
-- Name: idx_stripe_webhook_events_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_stripe_webhook_events_status ON public.stripe_webhook_events USING btree (status);


--
-- Name: idx_stripe_webhook_events_type; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_stripe_webhook_events_type ON public.stripe_webhook_events USING btree (event_type);


--
-- Name: idx_support_messages_ticket; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_support_messages_ticket ON public.support_messages USING btree (ticket_id, created_at);


--
-- Name: idx_support_tickets_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_support_tickets_status ON public.support_tickets USING btree (status, last_message_at DESC);


--
-- Name: idx_support_tickets_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_support_tickets_user ON public.support_tickets USING btree (user_id, last_message_at DESC);


--
-- Name: idx_suppressed_emails_email; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_suppressed_emails_email ON public.suppressed_emails USING btree (email);


--
-- Name: idx_unsubscribe_tokens_token; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_unsubscribe_tokens_token ON public.email_unsubscribe_tokens USING btree (token);


--
-- Name: idx_user_access_trial_ends_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_access_trial_ends_at ON public.user_access USING btree (trial_ends_at);


--
-- Name: idx_vault_files_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_vault_files_user ON public.vault_files USING btree (user_id, created_at DESC);


--
-- Name: idx_vault_folders_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_vault_folders_user ON public.vault_folders USING btree (user_id, is_favorite DESC, sort_order);


--
-- Name: idx_wa_recovery_contacts_phone; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wa_recovery_contacts_phone ON public.whatsapp_recovery_contacts USING btree (phone_e164);


--
-- Name: idx_wa_recovery_contacts_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wa_recovery_contacts_status ON public.whatsapp_recovery_contacts USING btree (status);


--
-- Name: idx_wa_recovery_messages_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wa_recovery_messages_created ON public.whatsapp_recovery_messages USING btree (created_at DESC);


--
-- Name: intern_signups_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX intern_signups_created_idx ON public.intern_campaign_signups USING btree (campaign, created_at);


--
-- Name: leads_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX leads_created_at_idx ON public.leads USING btree (created_at DESC);


--
-- Name: leads_email_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX leads_email_idx ON public.leads USING btree (lower(email));


--
-- Name: login_challenges_user_device_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX login_challenges_user_device_idx ON public.login_challenges USING btree (user_id, device_hash, created_at DESC);


--
-- Name: patient_records_patient_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX patient_records_patient_idx ON public.patient_records USING btree (patient_id, created_at DESC);


--
-- Name: prescription_templates_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX prescription_templates_user_idx ON public.prescription_templates USING btree (user_id, use_count DESC);


--
-- Name: prompt_library_items_author_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX prompt_library_items_author_idx ON public.prompt_library_items USING btree (author_id);


--
-- Name: prompt_library_items_visible_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX prompt_library_items_visible_idx ON public.prompt_library_items USING btree (hidden, rating_avg DESC, created_at DESC);


--
-- Name: stripe_one_time_purchases_access_end_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX stripe_one_time_purchases_access_end_idx ON public.stripe_one_time_purchases USING btree (access_end);


--
-- Name: stripe_one_time_purchases_boleto_pending_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX stripe_one_time_purchases_boleto_pending_idx ON public.stripe_one_time_purchases USING btree (boleto_expires_at) WHERE ((status = 'pending'::text) AND (payment_method = 'boleto'::text));


--
-- Name: stripe_one_time_purchases_category_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX stripe_one_time_purchases_category_idx ON public.stripe_one_time_purchases USING btree (payment_category, status, created_at DESC);


--
-- Name: stripe_one_time_purchases_email_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX stripe_one_time_purchases_email_idx ON public.stripe_one_time_purchases USING btree (lower(email));


--
-- Name: stripe_one_time_purchases_recovery_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX stripe_one_time_purchases_recovery_idx ON public.stripe_one_time_purchases USING btree (recovery_status, created_at DESC);


--
-- Name: stripe_one_time_purchases_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX stripe_one_time_purchases_user_idx ON public.stripe_one_time_purchases USING btree (user_id);


--
-- Name: studio_assistants_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX studio_assistants_user_idx ON public.studio_assistants USING btree (user_id, created_at);


--
-- Name: studio_threads_user_updated_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX studio_threads_user_updated_idx ON public.studio_threads USING btree (user_id, updated_at DESC);


--
-- Name: ward_admissions_active_bed_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX ward_admissions_active_bed_idx ON public.ward_admissions USING btree (bed_id) WHERE ((status = 'active'::text) AND (bed_id IS NOT NULL));


--
-- Name: ward_admissions_user_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ward_admissions_user_status_idx ON public.ward_admissions USING btree (user_id, status);


--
-- Name: ward_beds_unit_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ward_beds_unit_idx ON public.ward_beds USING btree (unit_id);


--
-- Name: ward_movements_admission_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ward_movements_admission_idx ON public.ward_movements USING btree (admission_id);


--
-- Name: ward_round_items_admission_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ward_round_items_admission_idx ON public.ward_round_items USING btree (admission_id, round_date DESC);


--
-- Name: ward_round_items_session_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ward_round_items_session_idx ON public.ward_round_items USING btree (session_id);


--
-- Name: ward_round_sessions_user_unit_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ward_round_sessions_user_unit_idx ON public.ward_round_sessions USING btree (user_id, unit_id, started_at DESC);


--
-- Name: ward_rounds_admission_date_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX ward_rounds_admission_date_idx ON public.ward_rounds USING btree (admission_id, round_date);


--
-- Name: active_sessions active_sessions_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER active_sessions_updated_at BEFORE UPDATE ON public.active_sessions FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: admin_notification_prefs admin_notification_prefs_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER admin_notification_prefs_updated_at BEFORE UPDATE ON public.admin_notification_prefs FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: commercial_policy commercial_policy_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER commercial_policy_updated_at BEFORE UPDATE ON public.commercial_policy FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: leads leads_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER leads_updated_at BEFORE UPDATE ON public.leads FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: legacy_trial_invites legacy_trial_invites_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER legacy_trial_invites_updated_at BEFORE UPDATE ON public.legacy_trial_invites FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: exam_requests on_exam_request_completed; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER on_exam_request_completed AFTER UPDATE ON public.exam_requests FOR EACH ROW EXECUTE FUNCTION public.notify_exam_request_completed();


--
-- Name: exam_requests on_exam_request_created; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER on_exam_request_created AFTER INSERT ON public.exam_requests FOR EACH ROW EXECUTE FUNCTION public.notify_exam_request_created();


--
-- Name: prescriptions on_prescription_pending_signature; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER on_prescription_pending_signature AFTER INSERT ON public.prescriptions FOR EACH ROW EXECUTE FUNCTION public.notify_prescription_pending_signature();


--
-- Name: profiles profiles_apply_intern_signup; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER profiles_apply_intern_signup BEFORE INSERT ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.apply_intern_signup_to_profile();


--
-- Name: prompt_library_ratings prompt_library_refresh_rating; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER prompt_library_refresh_rating AFTER INSERT OR DELETE OR UPDATE ON public.prompt_library_ratings FOR EACH ROW EXECUTE FUNCTION public.prompt_library_refresh_rating();


--
-- Name: prompt_library_items prompt_library_set_author; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER prompt_library_set_author BEFORE INSERT OR UPDATE OF kind, title, description, content, category, model ON public.prompt_library_items FOR EACH ROW EXECUTE FUNCTION public.prompt_library_set_author();


--
-- Name: referral_settings referral_settings_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER referral_settings_updated_at BEFORE UPDATE ON public.referral_settings FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: notes save_note_version_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER save_note_version_trigger BEFORE UPDATE ON public.notes FOR EACH ROW EXECUTE FUNCTION public.save_note_version();


--
-- Name: cases set_updated_at_cases; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER set_updated_at_cases BEFORE UPDATE ON public.cases FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();


--
-- Name: evidences set_updated_at_evidences; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER set_updated_at_evidences BEFORE UPDATE ON public.evidences FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();


--
-- Name: patients set_updated_at_patients; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER set_updated_at_patients BEFORE UPDATE ON public.patients FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();


--
-- Name: profiles set_updated_at_profiles; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER set_updated_at_profiles BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();


--
-- Name: stripe_one_time_purchases stripe_one_time_purchases_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER stripe_one_time_purchases_updated_at BEFORE UPDATE ON public.stripe_one_time_purchases FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: stripe_subscriptions stripe_subscriptions_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER stripe_subscriptions_updated_at BEFORE UPDATE ON public.stripe_subscriptions FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: stripe_webhook_events stripe_webhook_events_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER stripe_webhook_events_updated_at BEFORE UPDATE ON public.stripe_webhook_events FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: announcements trg_announcements_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_announcements_updated_at BEFORE UPDATE ON public.announcements FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: profiles trg_notify_admin_new_user; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_notify_admin_new_user AFTER INSERT ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.notify_admin_new_user();


--
-- Name: referrals trg_notify_admin_referral_converted; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_notify_admin_referral_converted AFTER UPDATE ON public.referrals FOR EACH ROW EXECUTE FUNCTION public.notify_admin_referral_converted();


--
-- Name: support_tickets trg_notify_admin_support_ticket; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_notify_admin_support_ticket AFTER INSERT ON public.support_tickets FOR EACH ROW EXECUTE FUNCTION public.notify_admin_support_ticket();


--
-- Name: prescription_library trg_prescription_library_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_prescription_library_updated_at BEFORE UPDATE ON public.prescription_library FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();


--
-- Name: support_tickets trg_support_tickets_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_support_tickets_updated_at BEFORE UPDATE ON public.support_tickets FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: trusted_devices trusted_devices_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trusted_devices_updated_at BEFORE UPDATE ON public.trusted_devices FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: conversations update_conversations_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_conversations_updated_at BEFORE UPDATE ON public.conversations FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: courtesy_access update_courtesy_access_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_courtesy_access_updated_at BEFORE UPDATE ON public.courtesy_access FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: exam_requests update_exam_requests_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_exam_requests_updated_at BEFORE UPDATE ON public.exam_requests FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: medical_documents update_medical_documents_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_medical_documents_updated_at BEFORE UPDATE ON public.medical_documents FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: notes update_notes_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_notes_updated_at BEFORE UPDATE ON public.notes FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: notifications update_notifications_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_notifications_updated_at BEFORE UPDATE ON public.notifications FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: prescriptions update_prescriptions_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_prescriptions_updated_at BEFORE UPDATE ON public.prescriptions FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: referrals update_referrals_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_referrals_updated_at BEFORE UPDATE ON public.referrals FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: user_onboarding update_user_onboarding_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_user_onboarding_updated_at BEFORE UPDATE ON public.user_onboarding FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: user_access user_access_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER user_access_updated_at BEFORE UPDATE ON public.user_access FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: user_lifecycle_email_events user_lifecycle_email_events_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER user_lifecycle_email_events_updated_at BEFORE UPDATE ON public.user_lifecycle_email_events FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: vault_files vault_files_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER vault_files_updated_at BEFORE UPDATE ON public.vault_files FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: vault_folders vault_folders_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER vault_folders_updated_at BEFORE UPDATE ON public.vault_folders FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: ward_admissions ward_admissions_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER ward_admissions_updated_at BEFORE UPDATE ON public.ward_admissions FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: ward_beds ward_beds_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER ward_beds_updated_at BEFORE UPDATE ON public.ward_beds FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: ward_round_items ward_round_items_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER ward_round_items_updated_at BEFORE UPDATE ON public.ward_round_items FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: ward_round_sessions ward_round_sessions_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER ward_round_sessions_updated_at BEFORE UPDATE ON public.ward_round_sessions FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: ward_rounds ward_rounds_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER ward_rounds_updated_at BEFORE UPDATE ON public.ward_rounds FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: ward_units ward_units_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER ward_units_updated_at BEFORE UPDATE ON public.ward_units FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: whatsapp_recovery_contacts whatsapp_recovery_contacts_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER whatsapp_recovery_contacts_updated_at BEFORE UPDATE ON public.whatsapp_recovery_contacts FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: admin_notification_reads admin_notification_reads_notification_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_notification_reads
    ADD CONSTRAINT admin_notification_reads_notification_id_fkey FOREIGN KEY (notification_id) REFERENCES public.admin_notifications(id) ON DELETE CASCADE;


--
-- Name: case_folders case_folders_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.case_folders
    ADD CONSTRAINT case_folders_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: cases cases_folder_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cases
    ADD CONSTRAINT cases_folder_id_fkey FOREIGN KEY (folder_id) REFERENCES public.case_folders(id) ON DELETE SET NULL;


--
-- Name: cases cases_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cases
    ADD CONSTRAINT cases_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


--
-- Name: cases cases_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cases
    ADD CONSTRAINT cases_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: conversations conversations_case_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.conversations
    ADD CONSTRAINT conversations_case_id_fkey FOREIGN KEY (case_id) REFERENCES public.cases(id) ON DELETE SET NULL;


--
-- Name: conversations conversations_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.conversations
    ADD CONSTRAINT conversations_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: evidences evidences_case_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evidences
    ADD CONSTRAINT evidences_case_id_fkey FOREIGN KEY (case_id) REFERENCES public.cases(id) ON DELETE CASCADE;


--
-- Name: evidences evidences_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evidences
    ADD CONSTRAINT evidences_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: exam_requests exam_requests_case_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_requests
    ADD CONSTRAINT exam_requests_case_id_fkey FOREIGN KEY (case_id) REFERENCES public.cases(id) ON DELETE SET NULL;


--
-- Name: exam_requests exam_requests_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_requests
    ADD CONSTRAINT exam_requests_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


--
-- Name: exam_requests exam_requests_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_requests
    ADD CONSTRAINT exam_requests_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: legacy_trial_invites legacy_trial_invites_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.legacy_trial_invites
    ADD CONSTRAINT legacy_trial_invites_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: medical_documents medical_documents_case_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.medical_documents
    ADD CONSTRAINT medical_documents_case_id_fkey FOREIGN KEY (case_id) REFERENCES public.cases(id) ON DELETE SET NULL;


--
-- Name: medical_documents medical_documents_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.medical_documents
    ADD CONSTRAINT medical_documents_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


--
-- Name: medical_documents medical_documents_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.medical_documents
    ADD CONSTRAINT medical_documents_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: messages messages_conversation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.messages
    ADD CONSTRAINT messages_conversation_id_fkey FOREIGN KEY (conversation_id) REFERENCES public.conversations(id) ON DELETE CASCADE;


--
-- Name: note_versions note_versions_note_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.note_versions
    ADD CONSTRAINT note_versions_note_id_fkey FOREIGN KEY (note_id) REFERENCES public.notes(id) ON DELETE CASCADE;


--
-- Name: notes notes_folder_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notes
    ADD CONSTRAINT notes_folder_id_fkey FOREIGN KEY (folder_id) REFERENCES public.vault_folders(id) ON DELETE SET NULL;


--
-- Name: notes notes_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notes
    ADD CONSTRAINT notes_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: notifications notifications_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: patient_records patient_records_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_records
    ADD CONSTRAINT patient_records_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


--
-- Name: patients patients_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patients
    ADD CONSTRAINT patients_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: prescriptions prescriptions_case_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescriptions
    ADD CONSTRAINT prescriptions_case_id_fkey FOREIGN KEY (case_id) REFERENCES public.cases(id) ON DELETE SET NULL;


--
-- Name: prescriptions prescriptions_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescriptions
    ADD CONSTRAINT prescriptions_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


--
-- Name: prescriptions prescriptions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescriptions
    ADD CONSTRAINT prescriptions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: profiles profiles_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: prompt_library_ratings prompt_library_ratings_item_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prompt_library_ratings
    ADD CONSTRAINT prompt_library_ratings_item_id_fkey FOREIGN KEY (item_id) REFERENCES public.prompt_library_items(id) ON DELETE CASCADE;


--
-- Name: rate_limits rate_limits_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rate_limits
    ADD CONSTRAINT rate_limits_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: stripe_one_time_purchases stripe_one_time_purchases_recovered_from_purchase_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.stripe_one_time_purchases
    ADD CONSTRAINT stripe_one_time_purchases_recovered_from_purchase_id_fkey FOREIGN KEY (recovered_from_purchase_id) REFERENCES public.stripe_one_time_purchases(id) ON DELETE SET NULL;


--
-- Name: stripe_one_time_purchases stripe_one_time_purchases_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.stripe_one_time_purchases
    ADD CONSTRAINT stripe_one_time_purchases_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: stripe_subscriptions stripe_subscriptions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.stripe_subscriptions
    ADD CONSTRAINT stripe_subscriptions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: support_messages support_messages_ticket_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.support_messages
    ADD CONSTRAINT support_messages_ticket_id_fkey FOREIGN KEY (ticket_id) REFERENCES public.support_tickets(id) ON DELETE CASCADE;


--
-- Name: user_access user_access_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_access
    ADD CONSTRAINT user_access_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: user_lifecycle_email_events user_lifecycle_email_events_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_lifecycle_email_events
    ADD CONSTRAINT user_lifecycle_email_events_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: user_onboarding user_onboarding_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_onboarding
    ADD CONSTRAINT user_onboarding_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: user_roles user_roles_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: vault_files vault_files_folder_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vault_files
    ADD CONSTRAINT vault_files_folder_id_fkey FOREIGN KEY (folder_id) REFERENCES public.vault_folders(id) ON DELETE SET NULL;


--
-- Name: ward_admissions ward_admissions_bed_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ward_admissions
    ADD CONSTRAINT ward_admissions_bed_id_fkey FOREIGN KEY (bed_id) REFERENCES public.ward_beds(id) ON DELETE SET NULL;


--
-- Name: ward_admissions ward_admissions_unit_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ward_admissions
    ADD CONSTRAINT ward_admissions_unit_id_fkey FOREIGN KEY (unit_id) REFERENCES public.ward_units(id) ON DELETE SET NULL;


--
-- Name: ward_beds ward_beds_unit_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ward_beds
    ADD CONSTRAINT ward_beds_unit_id_fkey FOREIGN KEY (unit_id) REFERENCES public.ward_units(id) ON DELETE CASCADE;


--
-- Name: ward_movements ward_movements_admission_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ward_movements
    ADD CONSTRAINT ward_movements_admission_id_fkey FOREIGN KEY (admission_id) REFERENCES public.ward_admissions(id) ON DELETE CASCADE;


--
-- Name: ward_round_items ward_round_items_admission_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ward_round_items
    ADD CONSTRAINT ward_round_items_admission_id_fkey FOREIGN KEY (admission_id) REFERENCES public.ward_admissions(id) ON DELETE CASCADE;


--
-- Name: ward_round_items ward_round_items_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ward_round_items
    ADD CONSTRAINT ward_round_items_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.ward_round_sessions(id) ON DELETE CASCADE;


--
-- Name: ward_round_sessions ward_round_sessions_unit_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ward_round_sessions
    ADD CONSTRAINT ward_round_sessions_unit_id_fkey FOREIGN KEY (unit_id) REFERENCES public.ward_units(id) ON DELETE SET NULL;


--
-- Name: ward_rounds ward_rounds_admission_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ward_rounds
    ADD CONSTRAINT ward_rounds_admission_id_fkey FOREIGN KEY (admission_id) REFERENCES public.ward_admissions(id) ON DELETE CASCADE;


--
-- Name: whatsapp_recovery_contacts whatsapp_recovery_contacts_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.whatsapp_recovery_contacts
    ADD CONSTRAINT whatsapp_recovery_contacts_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: whatsapp_recovery_messages whatsapp_recovery_messages_contact_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.whatsapp_recovery_messages
    ADD CONSTRAINT whatsapp_recovery_messages_contact_id_fkey FOREIGN KEY (contact_id) REFERENCES public.whatsapp_recovery_contacts(id) ON DELETE CASCADE;


--
-- Name: leads Admins can delete leads; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can delete leads" ON public.leads FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: security_events Admins can delete security events; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can delete security events" ON public.security_events FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: courtesy_access Admins can grant courtesy access; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can grant courtesy access" ON public.courtesy_access FOR INSERT TO authenticated WITH CHECK ((public.has_role(auth.uid(), 'admin'::public.app_role) AND (auth.uid() = granted_by)));


--
-- Name: referral_settings Admins can manage referral settings; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage referral settings" ON public.referral_settings TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: email_send_log Admins can read send log; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can read send log" ON public.email_send_log FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: suppressed_emails Admins can read suppressed emails; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can read suppressed emails" ON public.suppressed_emails FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: courtesy_access Admins can revoke courtesy access; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can revoke courtesy access" ON public.courtesy_access FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: courtesy_access Admins can update courtesy access; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can update courtesy access" ON public.courtesy_access FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: referrals Admins can update referrals; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can update referrals" ON public.referrals FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: stripe_webhook_events Admins can view Stripe webhook events; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can view Stripe webhook events" ON public.stripe_webhook_events FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: user_access Admins can view all access; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can view all access" ON public.user_access FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: courtesy_access Admins can view all courtesy access; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can view all courtesy access" ON public.courtesy_access FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: legacy_trial_invites Admins can view all legacy trial invites; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can view all legacy trial invites" ON public.legacy_trial_invites FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: referral_codes Admins can view all referral codes; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can view all referral codes" ON public.referral_codes FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: referrals Admins can view all referrals; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can view all referrals" ON public.referrals FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: security_events Admins can view security events; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can view security events" ON public.security_events FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: black_recovery_emails Admins read black recovery emails; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins read black recovery emails" ON public.black_recovery_emails FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: whatsapp_opt_outs Admins read wa opt outs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins read wa opt outs" ON public.whatsapp_opt_outs FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: whatsapp_recovery_contacts Admins read wa recovery contacts; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins read wa recovery contacts" ON public.whatsapp_recovery_contacts FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: whatsapp_recovery_messages Admins read wa recovery messages; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins read wa recovery messages" ON public.whatsapp_recovery_messages FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: intern_campaign_signups Admins update intern signups; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins update intern signups" ON public.intern_campaign_signups FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: page_views Anyone can log a page view; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can log a page view" ON public.page_views FOR INSERT TO authenticated, anon WITH CHECK (((path IS NOT NULL) AND ((length(path) >= 1) AND (length(path) <= 512)) AND (COALESCE(length(referrer), 0) <= 1024) AND (COALESCE(length(session_id), 0) <= 128) AND (COALESCE(length(user_agent), 0) <= 512) AND (COALESCE(length(device), 0) <= 64) AND (COALESCE(length(country), 0) <= 64)));


--
-- Name: leads Anyone can submit a lead; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can submit a lead" ON public.leads FOR INSERT TO authenticated, anon WITH CHECK (true);


--
-- Name: notifications Notifications are system-generated only; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Notifications are system-generated only" ON public.notifications FOR INSERT TO authenticated WITH CHECK (false);


--
-- Name: patient_records Own records delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Own records delete" ON public.patient_records FOR DELETE TO authenticated USING ((auth.uid() = user_id));


--
-- Name: patient_records Own records insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Own records insert" ON public.patient_records FOR INSERT TO authenticated WITH CHECK (((auth.uid() = user_id) AND (EXISTS ( SELECT 1
   FROM public.patients p
  WHERE ((p.id = patient_records.patient_id) AND (p.user_id = auth.uid()))))));


--
-- Name: patient_records Own records select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Own records select" ON public.patient_records FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: studio_assistants Own studio assistants; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Own studio assistants" ON public.studio_assistants TO authenticated USING ((user_id = auth.uid())) WITH CHECK ((user_id = auth.uid()));


--
-- Name: studio_threads Own studio threads; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Own studio threads" ON public.studio_threads TO authenticated USING ((user_id = auth.uid())) WITH CHECK ((user_id = auth.uid()));


--
-- Name: prescription_templates Own templates delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Own templates delete" ON public.prescription_templates FOR DELETE TO authenticated USING ((auth.uid() = user_id));


--
-- Name: prescription_templates Own templates insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Own templates insert" ON public.prescription_templates FOR INSERT TO authenticated WITH CHECK ((auth.uid() = user_id));


--
-- Name: prescription_templates Own templates select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Own templates select" ON public.prescription_templates FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: prescription_templates Own templates update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Own templates update" ON public.prescription_templates FOR UPDATE TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: vault_files Own vault files; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Own vault files" ON public.vault_files TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: vault_folders Own vault folders; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Own vault folders" ON public.vault_folders TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: ward_round_items Owner manages round items; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Owner manages round items" ON public.ward_round_items TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: ward_round_sessions Owner manages round sessions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Owner manages round sessions" ON public.ward_round_sessions TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: prompt_library_ratings Prompteca: apagar minha avaliação; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Prompteca: apagar minha avaliação" ON public.prompt_library_ratings FOR DELETE TO authenticated USING ((user_id = auth.uid()));


--
-- Name: prompt_library_ratings Prompteca: avaliar de outros autores; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Prompteca: avaliar de outros autores" ON public.prompt_library_ratings FOR INSERT TO authenticated WITH CHECK (((user_id = auth.uid()) AND (EXISTS ( SELECT 1
   FROM public.prompt_library_items i
  WHERE ((i.id = prompt_library_ratings.item_id) AND (i.author_id <> auth.uid()) AND (i.hidden = false))))));


--
-- Name: prompt_library_items Prompteca: editar os meus; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Prompteca: editar os meus" ON public.prompt_library_items FOR UPDATE TO authenticated USING ((author_id = auth.uid())) WITH CHECK ((author_id = auth.uid()));


--
-- Name: prompt_library_items Prompteca: excluir os meus ou como equipe; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Prompteca: excluir os meus ou como equipe" ON public.prompt_library_items FOR DELETE TO authenticated USING (((author_id = auth.uid()) OR public.is_staff(auth.uid())));


--
-- Name: prompt_library_ratings Prompteca: mudar minha avaliação; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Prompteca: mudar minha avaliação" ON public.prompt_library_ratings FOR UPDATE TO authenticated USING ((user_id = auth.uid())) WITH CHECK ((user_id = auth.uid()));


--
-- Name: prompt_library_items Prompteca: publicar como eu; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Prompteca: publicar como eu" ON public.prompt_library_items FOR INSERT TO authenticated WITH CHECK ((author_id = auth.uid()));


--
-- Name: prompt_library_ratings Prompteca: ver minhas avaliações; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Prompteca: ver minhas avaliações" ON public.prompt_library_ratings FOR SELECT TO authenticated USING ((user_id = auth.uid()));


--
-- Name: prompt_library_items Prompteca: ver publicados, os meus ou como equipe; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Prompteca: ver publicados, os meus ou como equipe" ON public.prompt_library_items FOR SELECT TO authenticated USING (((hidden = false) OR (author_id = auth.uid()) OR public.is_staff(auth.uid())));


--
-- Name: email_send_log Service role can insert send log; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Service role can insert send log" ON public.email_send_log FOR INSERT TO service_role WITH CHECK (true);


--
-- Name: suppressed_emails Service role can insert suppressed emails; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Service role can insert suppressed emails" ON public.suppressed_emails FOR INSERT WITH CHECK ((auth.role() = 'service_role'::text));


--
-- Name: email_unsubscribe_tokens Service role can insert tokens; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Service role can insert tokens" ON public.email_unsubscribe_tokens FOR INSERT WITH CHECK ((auth.role() = 'service_role'::text));


--
-- Name: email_send_state Service role can manage send state; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Service role can manage send state" ON public.email_send_state USING ((auth.role() = 'service_role'::text)) WITH CHECK ((auth.role() = 'service_role'::text));


--
-- Name: email_unsubscribe_tokens Service role can mark tokens as used; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Service role can mark tokens as used" ON public.email_unsubscribe_tokens FOR UPDATE USING ((auth.role() = 'service_role'::text)) WITH CHECK ((auth.role() = 'service_role'::text));


--
-- Name: email_send_log Service role can read send log; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Service role can read send log" ON public.email_send_log FOR SELECT TO service_role USING (true);


--
-- Name: suppressed_emails Service role can read suppressed emails; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Service role can read suppressed emails" ON public.suppressed_emails FOR SELECT USING ((auth.role() = 'service_role'::text));


--
-- Name: email_unsubscribe_tokens Service role can read tokens; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Service role can read tokens" ON public.email_unsubscribe_tokens FOR SELECT USING ((auth.role() = 'service_role'::text));


--
-- Name: email_send_log Service role can update send log; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Service role can update send log" ON public.email_send_log FOR UPDATE TO service_role USING (true) WITH CHECK (true);


--
-- Name: user_onboarding Service role manages onboarding; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Service role manages onboarding" ON public.user_onboarding TO service_role USING (true) WITH CHECK (true);


--
-- Name: commercial_policy Staff can read commercial policy; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Staff can read commercial policy" ON public.commercial_policy FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));


--
-- Name: leads Staff can read leads; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Staff can read leads" ON public.leads FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));


--
-- Name: stripe_one_time_purchases Staff can read one-time purchases; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Staff can read one-time purchases" ON public.stripe_one_time_purchases FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));


--
-- Name: page_views Staff can read page views; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Staff can read page views" ON public.page_views FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));


--
-- Name: leads Staff can update leads; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Staff can update leads" ON public.leads FOR UPDATE TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));


--
-- Name: stripe_one_time_purchases Staff can update recovery status; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Staff can update recovery status" ON public.stripe_one_time_purchases FOR UPDATE TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));


--
-- Name: admin_notifications Staff can view admin notifications; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Staff can view admin notifications" ON public.admin_notifications FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));


--
-- Name: user_lifecycle_email_events Staff can view lifecycle email events; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Staff can view lifecycle email events" ON public.user_lifecycle_email_events FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));


--
-- Name: admin_notification_prefs Staff manage own notification prefs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Staff manage own notification prefs" ON public.admin_notification_prefs TO authenticated USING (((user_id = auth.uid()) AND public.is_staff(auth.uid()))) WITH CHECK (((user_id = auth.uid()) AND public.is_staff(auth.uid())));


--
-- Name: admin_notification_reads Staff manage own reads; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Staff manage own reads" ON public.admin_notification_reads TO authenticated USING (((user_id = auth.uid()) AND public.is_staff(auth.uid()))) WITH CHECK (((user_id = auth.uid()) AND public.is_staff(auth.uid())));


--
-- Name: intern_campaign_signups Staff read intern signups; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Staff read intern signups" ON public.intern_campaign_signups FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));


--
-- Name: messages Users can create messages in their conversations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create messages in their conversations" ON public.messages FOR INSERT WITH CHECK ((EXISTS ( SELECT 1
   FROM public.conversations
  WHERE ((conversations.id = messages.conversation_id) AND (conversations.user_id = auth.uid())))));


--
-- Name: cases Users can create own cases; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create own cases" ON public.cases FOR INSERT TO authenticated WITH CHECK ((auth.uid() = user_id));


--
-- Name: evidences Users can create own evidences; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create own evidences" ON public.evidences FOR INSERT TO authenticated WITH CHECK ((auth.uid() = user_id));


--
-- Name: exam_requests Users can create own exam requests; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create own exam requests" ON public.exam_requests FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: medical_documents Users can create own medical documents; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create own medical documents" ON public.medical_documents FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: note_versions Users can create own note versions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create own note versions" ON public.note_versions FOR INSERT WITH CHECK ((EXISTS ( SELECT 1
   FROM public.notes
  WHERE ((notes.id = note_versions.note_id) AND (notes.user_id = auth.uid())))));


--
-- Name: notes Users can create own notes; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create own notes" ON public.notes FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: patients Users can create own patients; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create own patients" ON public.patients FOR INSERT TO authenticated WITH CHECK ((auth.uid() = user_id));


--
-- Name: prescriptions Users can create own prescriptions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create own prescriptions" ON public.prescriptions FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: profiles Users can create own profile; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create own profile" ON public.profiles FOR INSERT WITH CHECK ((auth.uid() = id));


--
-- Name: conversations Users can create their own conversations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create their own conversations" ON public.conversations FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: messages Users can delete messages from their conversations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete messages from their conversations" ON public.messages FOR DELETE USING ((EXISTS ( SELECT 1
   FROM public.conversations
  WHERE ((conversations.id = messages.conversation_id) AND (conversations.user_id = auth.uid())))));


--
-- Name: cases Users can delete own cases; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete own cases" ON public.cases FOR DELETE TO authenticated USING ((auth.uid() = user_id));


--
-- Name: evidences Users can delete own evidences; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete own evidences" ON public.evidences FOR DELETE TO authenticated USING ((auth.uid() = user_id));


--
-- Name: exam_requests Users can delete own exam requests; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete own exam requests" ON public.exam_requests FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: medical_documents Users can delete own medical documents; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete own medical documents" ON public.medical_documents FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: notes Users can delete own notes; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete own notes" ON public.notes FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: notifications Users can delete own notifications; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete own notifications" ON public.notifications FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: patients Users can delete own patients; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete own patients" ON public.patients FOR DELETE TO authenticated USING ((auth.uid() = user_id));


--
-- Name: prescriptions Users can delete own prescriptions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete own prescriptions" ON public.prescriptions FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: profiles Users can delete own profile; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete own profile" ON public.profiles FOR DELETE TO authenticated USING ((auth.uid() = id));


--
-- Name: conversations Users can delete their own conversations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete their own conversations" ON public.conversations FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: user_onboarding Users can insert own onboarding; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can insert own onboarding" ON public.user_onboarding FOR INSERT TO authenticated WITH CHECK ((auth.uid() = user_id));


--
-- Name: cases Users can update own cases; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update own cases" ON public.cases FOR UPDATE TO authenticated USING ((auth.uid() = user_id));


--
-- Name: evidences Users can update own evidences; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update own evidences" ON public.evidences FOR UPDATE TO authenticated USING ((auth.uid() = user_id));


--
-- Name: exam_requests Users can update own exam requests; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update own exam requests" ON public.exam_requests FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: medical_documents Users can update own medical documents; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update own medical documents" ON public.medical_documents FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: notes Users can update own notes; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update own notes" ON public.notes FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: notifications Users can update own notifications; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update own notifications" ON public.notifications FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: user_onboarding Users can update own onboarding; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update own onboarding" ON public.user_onboarding FOR UPDATE TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: patients Users can update own patients; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update own patients" ON public.patients FOR UPDATE TO authenticated USING ((auth.uid() = user_id));


--
-- Name: prescriptions Users can update own prescriptions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update own prescriptions" ON public.prescriptions FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: profiles Users can update own profile; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE TO authenticated USING ((auth.uid() = id));


--
-- Name: conversations Users can update their own conversations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own conversations" ON public.conversations FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: messages Users can view messages from their conversations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view messages from their conversations" ON public.messages FOR SELECT USING ((EXISTS ( SELECT 1
   FROM public.conversations
  WHERE ((conversations.id = messages.conversation_id) AND (conversations.user_id = auth.uid())))));


--
-- Name: stripe_subscriptions Users can view own Stripe subscription state; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view own Stripe subscription state" ON public.stripe_subscriptions FOR SELECT TO authenticated USING (((auth.uid() = user_id) OR public.has_role(auth.uid(), 'admin'::public.app_role)));


--
-- Name: user_access Users can view own access; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view own access" ON public.user_access FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: cases Users can view own cases; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view own cases" ON public.cases FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: courtesy_access Users can view own courtesy access; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view own courtesy access" ON public.courtesy_access FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: evidences Users can view own evidences; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view own evidences" ON public.evidences FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: exam_requests Users can view own exam requests; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view own exam requests" ON public.exam_requests FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: medical_documents Users can view own medical documents; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view own medical documents" ON public.medical_documents FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: note_versions Users can view own note versions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view own note versions" ON public.note_versions FOR SELECT USING ((EXISTS ( SELECT 1
   FROM public.notes
  WHERE ((notes.id = note_versions.note_id) AND (notes.user_id = auth.uid())))));


--
-- Name: notes Users can view own notes; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view own notes" ON public.notes FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: notifications Users can view own notifications; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view own notifications" ON public.notifications FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: user_onboarding Users can view own onboarding; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view own onboarding" ON public.user_onboarding FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: patients Users can view own patients; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view own patients" ON public.patients FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: prescriptions Users can view own prescriptions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view own prescriptions" ON public.prescriptions FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: profiles Users can view own profile; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view own profile" ON public.profiles FOR SELECT TO authenticated USING ((auth.uid() = id));


--
-- Name: rate_limits Users can view own rate limits; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view own rate limits" ON public.rate_limits FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: referral_codes Users can view own referral code; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view own referral code" ON public.referral_codes FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: referrals Users can view own referrals (as referrer); Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view own referrals (as referrer)" ON public.referrals FOR SELECT TO authenticated USING ((auth.uid() = referrer_id));


--
-- Name: user_roles Users can view own roles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view own roles" ON public.user_roles FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: conversations Users can view their own conversations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own conversations" ON public.conversations FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: legacy_trial_invites Users can view their own legacy trial invite; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own legacy trial invite" ON public.legacy_trial_invites FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: prescription_library Users delete own prescription library; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users delete own prescription library" ON public.prescription_library FOR DELETE TO authenticated USING ((auth.uid() = user_id));


--
-- Name: prescription_library Users insert own prescription library; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users insert own prescription library" ON public.prescription_library FOR INSERT TO authenticated WITH CHECK ((auth.uid() = user_id));


--
-- Name: case_folders Users manage their own case folders; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users manage their own case folders" ON public.case_folders TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: trusted_devices Users remove own devices; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users remove own devices" ON public.trusted_devices FOR DELETE TO authenticated USING ((auth.uid() = user_id));


--
-- Name: prescription_library Users update own prescription library; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users update own prescription library" ON public.prescription_library FOR UPDATE TO authenticated USING ((auth.uid() = user_id));


--
-- Name: active_sessions Users view own active session; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users view own active session" ON public.active_sessions FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: trusted_devices Users view own devices; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users view own devices" ON public.trusted_devices FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: prescription_library Users view own prescription library; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users view own prescription library" ON public.prescription_library FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: stripe_one_time_purchases Users view their own annual purchases; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users view their own annual purchases" ON public.stripe_one_time_purchases FOR SELECT TO authenticated USING (((user_id = auth.uid()) OR public.is_staff(auth.uid())));


--
-- Name: announcements active announcements readable; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "active announcements readable" ON public.announcements FOR SELECT USING (((active = true) AND (starts_at <= now()) AND ((ends_at IS NULL) OR (ends_at > now()))));


--
-- Name: active_sessions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.active_sessions ENABLE ROW LEVEL SECURITY;

--
-- Name: announcements admin manage announcements; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "admin manage announcements" ON public.announcements TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: feature_flags admin manage flags; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "admin manage flags" ON public.feature_flags TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: audit_log admin read audit; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "admin read audit" ON public.audit_log FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: admin_notification_prefs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.admin_notification_prefs ENABLE ROW LEVEL SECURITY;

--
-- Name: admin_notification_reads; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.admin_notification_reads ENABLE ROW LEVEL SECURITY;

--
-- Name: admin_notifications; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.admin_notifications ENABLE ROW LEVEL SECURITY;

--
-- Name: ai_usage_logs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.ai_usage_logs ENABLE ROW LEVEL SECURITY;

--
-- Name: announcements; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;

--
-- Name: audit_log; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;

--
-- Name: bird_webhook_events; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.bird_webhook_events ENABLE ROW LEVEL SECURITY;

--
-- Name: black_recovery_emails; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.black_recovery_emails ENABLE ROW LEVEL SECURITY;

--
-- Name: case_folders; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.case_folders ENABLE ROW LEVEL SECURITY;

--
-- Name: cases; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.cases ENABLE ROW LEVEL SECURITY;

--
-- Name: commercial_policy; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.commercial_policy ENABLE ROW LEVEL SECURITY;

--
-- Name: conversations; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;

--
-- Name: courtesy_access; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.courtesy_access ENABLE ROW LEVEL SECURITY;

--
-- Name: email_send_log; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.email_send_log ENABLE ROW LEVEL SECURITY;

--
-- Name: email_send_state; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.email_send_state ENABLE ROW LEVEL SECURITY;

--
-- Name: email_unsubscribe_tokens; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.email_unsubscribe_tokens ENABLE ROW LEVEL SECURITY;

--
-- Name: evidences; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.evidences ENABLE ROW LEVEL SECURITY;

--
-- Name: exam_requests; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.exam_requests ENABLE ROW LEVEL SECURITY;

--
-- Name: feature_flags; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.feature_flags ENABLE ROW LEVEL SECURITY;

--
-- Name: support_messages insert messages on accessible ticket; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "insert messages on accessible ticket" ON public.support_messages FOR INSERT TO authenticated WITH CHECK ((EXISTS ( SELECT 1
   FROM public.support_tickets t
  WHERE ((t.id = support_messages.ticket_id) AND ((t.user_id = auth.uid()) OR public.is_staff(auth.uid()))))));


--
-- Name: intern_campaign_signups; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.intern_campaign_signups ENABLE ROW LEVEL SECURITY;

--
-- Name: leads; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;

--
-- Name: legacy_trial_invites; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.legacy_trial_invites ENABLE ROW LEVEL SECURITY;

--
-- Name: login_challenges; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.login_challenges ENABLE ROW LEVEL SECURITY;

--
-- Name: medical_documents; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.medical_documents ENABLE ROW LEVEL SECURITY;

--
-- Name: messages; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

--
-- Name: note_versions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.note_versions ENABLE ROW LEVEL SECURITY;

--
-- Name: notes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;

--
-- Name: notifications; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

--
-- Name: ward_admissions own ward_admissions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own ward_admissions" ON public.ward_admissions TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: ward_beds own ward_beds; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own ward_beds" ON public.ward_beds TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: ward_movements own ward_movements; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own ward_movements" ON public.ward_movements TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: ward_rounds own ward_rounds; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own ward_rounds" ON public.ward_rounds TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: ward_units own ward_units; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own ward_units" ON public.ward_units TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: page_views; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.page_views ENABLE ROW LEVEL SECURITY;

--
-- Name: patient_records; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.patient_records ENABLE ROW LEVEL SECURITY;

--
-- Name: patients; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.patients ENABLE ROW LEVEL SECURITY;

--
-- Name: prescription_library; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.prescription_library ENABLE ROW LEVEL SECURITY;

--
-- Name: prescription_templates; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.prescription_templates ENABLE ROW LEVEL SECURITY;

--
-- Name: prescriptions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.prescriptions ENABLE ROW LEVEL SECURITY;

--
-- Name: profiles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

--
-- Name: prompt_library_items; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.prompt_library_items ENABLE ROW LEVEL SECURITY;

--
-- Name: prompt_library_ratings; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.prompt_library_ratings ENABLE ROW LEVEL SECURITY;

--
-- Name: rate_limits; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

--
-- Name: support_messages read messages of accessible ticket; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "read messages of accessible ticket" ON public.support_messages FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.support_tickets t
  WHERE ((t.id = support_messages.ticket_id) AND ((t.user_id = auth.uid()) OR public.is_staff(auth.uid()))))));


--
-- Name: referral_codes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.referral_codes ENABLE ROW LEVEL SECURITY;

--
-- Name: referral_settings; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.referral_settings ENABLE ROW LEVEL SECURITY;

--
-- Name: referrals; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;

--
-- Name: security_events; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.security_events ENABLE ROW LEVEL SECURITY;

--
-- Name: support_messages staff mark read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "staff mark read" ON public.support_messages FOR UPDATE TO authenticated USING (public.is_staff(auth.uid()));


--
-- Name: ai_usage_logs staff read ai usage; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "staff read ai usage" ON public.ai_usage_logs FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));


--
-- Name: support_tickets staff update tickets; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "staff update tickets" ON public.support_tickets FOR UPDATE TO authenticated USING (public.is_staff(auth.uid()));


--
-- Name: stripe_one_time_purchases; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.stripe_one_time_purchases ENABLE ROW LEVEL SECURITY;

--
-- Name: stripe_subscriptions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.stripe_subscriptions ENABLE ROW LEVEL SECURITY;

--
-- Name: stripe_webhook_events; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.stripe_webhook_events ENABLE ROW LEVEL SECURITY;

--
-- Name: studio_assistants; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.studio_assistants ENABLE ROW LEVEL SECURITY;

--
-- Name: studio_threads; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.studio_threads ENABLE ROW LEVEL SECURITY;

--
-- Name: support_messages; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.support_messages ENABLE ROW LEVEL SECURITY;

--
-- Name: support_tickets; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;

--
-- Name: suppressed_emails; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.suppressed_emails ENABLE ROW LEVEL SECURITY;

--
-- Name: trusted_devices; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.trusted_devices ENABLE ROW LEVEL SECURITY;

--
-- Name: user_feedback user insert own feedback; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "user insert own feedback" ON public.user_feedback FOR INSERT TO authenticated WITH CHECK ((auth.uid() = user_id));


--
-- Name: user_feedback user read own feedback; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "user read own feedback" ON public.user_feedback FOR SELECT TO authenticated USING (((auth.uid() = user_id) OR public.is_staff(auth.uid())));


--
-- Name: user_access; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_access ENABLE ROW LEVEL SECURITY;

--
-- Name: user_feedback; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_feedback ENABLE ROW LEVEL SECURITY;

--
-- Name: user_lifecycle_email_events; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_lifecycle_email_events ENABLE ROW LEVEL SECURITY;

--
-- Name: user_onboarding; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_onboarding ENABLE ROW LEVEL SECURITY;

--
-- Name: user_roles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

--
-- Name: support_tickets users create own tickets; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users create own tickets" ON public.support_tickets FOR INSERT TO authenticated WITH CHECK ((auth.uid() = user_id));


--
-- Name: support_tickets users read own tickets; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users read own tickets" ON public.support_tickets FOR SELECT TO authenticated USING (((auth.uid() = user_id) OR public.is_staff(auth.uid())));


--
-- Name: support_tickets users update own tickets; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users update own tickets" ON public.support_tickets FOR UPDATE TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: vault_files; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.vault_files ENABLE ROW LEVEL SECURITY;

--
-- Name: vault_folders; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.vault_folders ENABLE ROW LEVEL SECURITY;

--
-- Name: ward_admissions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.ward_admissions ENABLE ROW LEVEL SECURITY;

--
-- Name: ward_beds; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.ward_beds ENABLE ROW LEVEL SECURITY;

--
-- Name: ward_movements; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.ward_movements ENABLE ROW LEVEL SECURITY;

--
-- Name: ward_round_items; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.ward_round_items ENABLE ROW LEVEL SECURITY;

--
-- Name: ward_round_sessions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.ward_round_sessions ENABLE ROW LEVEL SECURITY;

--
-- Name: ward_rounds; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.ward_rounds ENABLE ROW LEVEL SECURITY;

--
-- Name: ward_units; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.ward_units ENABLE ROW LEVEL SECURITY;

--
-- Name: whatsapp_opt_outs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.whatsapp_opt_outs ENABLE ROW LEVEL SECURITY;

--
-- Name: whatsapp_recovery_contacts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.whatsapp_recovery_contacts ENABLE ROW LEVEL SECURITY;

--
-- Name: whatsapp_recovery_messages; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.whatsapp_recovery_messages ENABLE ROW LEVEL SECURITY;

--
-- PostgreSQL database dump complete
--

\unrestrict 0j7uJluGZ2PWhGeUbrolwqOofO11YjBRdyWqiiy4ncl0gW82lAceBhpa87lQRb3

-- migração 0021
-- Minutos de voz usados no Modo Escuta e no Round (Artur, 17/12/2026). Só o servidor grava;
-- a pessoa lê o próprio uso. "ref" identifica o áudio, para uma nova tentativa não contar duas vezes.
CREATE TABLE IF NOT EXISTS public.voice_usage (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('escuta', 'round')),
  ref text NOT NULL,
  seconds integer NOT NULL CHECK (seconds >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, kind, ref)
);
CREATE INDEX IF NOT EXISTS voice_usage_user_time_idx ON public.voice_usage (user_id, created_at);
ALTER TABLE public.voice_usage ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Owner reads own voice usage" ON public.voice_usage;
CREATE POLICY "Owner reads own voice usage" ON public.voice_usage FOR SELECT TO authenticated USING (auth.uid() = user_id);
REVOKE ALL ON public.voice_usage FROM anon, authenticated;
GRANT SELECT ON public.voice_usage TO authenticated;
GRANT ALL ON public.voice_usage TO service_role;

-- migração 0022
-- Recuperador de vendas: renovação que falhou no Stripe (payment-recovery-run).
-- Regra em supabase/functions/_shared/payment-recovery.ts. Uma linha por fatura + etapa.
-- first_notice é o aviso do dia 0, gravado pelo stripe-webhook mesmo com a flag desligada.
CREATE TABLE IF NOT EXISTS public.payment_recovery_emails (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stripe_subscription_id text,
  invoice_id text NOT NULL,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  step text NOT NULL CHECK (step IN ('first_notice', 'check_in', 'warning', 'standby', 'last_call')),
  amount_cents integer,
  outcome text NOT NULL DEFAULT 'sending' CHECK (outcome IN ('sending', 'sent', 'suppressed')),
  sent_at timestamptz NOT NULL DEFAULT now(),
  recovered_at timestamptz,
  UNIQUE (invoice_id, step)
);
CREATE INDEX IF NOT EXISTS idx_payment_recovery_subscription ON public.payment_recovery_emails (stripe_subscription_id);
GRANT SELECT ON public.payment_recovery_emails TO authenticated;
GRANT ALL ON public.payment_recovery_emails TO service_role;
ALTER TABLE public.payment_recovery_emails ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admins read payment recovery emails" ON public.payment_recovery_emails;
CREATE POLICY "Admins read payment recovery emails" ON public.payment_recovery_emails
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Começa desligado. Liga os e-mails E o stand-by; desligar libera o acesso na hora.
INSERT INTO public.feature_flags (key, description, enabled_global)
VALUES ('payment_recovery_auto', 'Recuperador de vendas: e-mails de renovação em aberto e stand-by após o aviso', false)
ON CONFLICT (key) DO NOTHING;

-- O agendamento NÃO fica aqui: ele depende do servidor. A produção é a VPS, e registrar a URL
-- do projeto antigo acionaria o ambiente errado. Passo a passo em docs/time-de-agentes.md.
