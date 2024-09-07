--
-- PostgreSQL database dump
--

-- Dumped from database version 16.4
-- Dumped by pg_dump version 16.4 (Homebrew)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: enum_Circulars_targetType; Type: TYPE; Schema: public; Owner: gmhdb_owner
--

CREATE TYPE public."enum_Circulars_targetType" AS ENUM (
    'all',
    'department',
    'specific'
);


ALTER TYPE public."enum_Circulars_targetType" OWNER TO gmhdb_owner;

--
-- Name: enum_Requests_accountStatus; Type: TYPE; Schema: public; Owner: gmhdb_owner
--

CREATE TYPE public."enum_Requests_accountStatus" AS ENUM (
    'pending',
    'paid'
);


ALTER TYPE public."enum_Requests_accountStatus" OWNER TO gmhdb_owner;

--
-- Name: enum_Requests_cfoApprovalStatus; Type: TYPE; Schema: public; Owner: gmhdb_owner
--

CREATE TYPE public."enum_Requests_cfoApprovalStatus" AS ENUM (
    'pending',
    'approved',
    'rejected'
);


ALTER TYPE public."enum_Requests_cfoApprovalStatus" OWNER TO gmhdb_owner;

--
-- Name: enum_Requests_cooApprovalStatus; Type: TYPE; Schema: public; Owner: gmhdb_owner
--

CREATE TYPE public."enum_Requests_cooApprovalStatus" AS ENUM (
    'pending',
    'approved',
    'rejected'
);


ALTER TYPE public."enum_Requests_cooApprovalStatus" OWNER TO gmhdb_owner;

--
-- Name: enum_Requests_finalStatus; Type: TYPE; Schema: public; Owner: gmhdb_owner
--

CREATE TYPE public."enum_Requests_finalStatus" AS ENUM (
    'pending',
    'approved',
    'rejected'
);


ALTER TYPE public."enum_Requests_finalStatus" OWNER TO gmhdb_owner;

--
-- Name: enum_Requests_hodApprovalStatus; Type: TYPE; Schema: public; Owner: gmhdb_owner
--

CREATE TYPE public."enum_Requests_hodApprovalStatus" AS ENUM (
    'pending',
    'approved',
    'rejected'
);


ALTER TYPE public."enum_Requests_hodApprovalStatus" OWNER TO gmhdb_owner;

--
-- Name: enum_Requests_mdApprovalStatus; Type: TYPE; Schema: public; Owner: gmhdb_owner
--

CREATE TYPE public."enum_Requests_mdApprovalStatus" AS ENUM (
    'pending',
    'approved',
    'rejected'
);


ALTER TYPE public."enum_Requests_mdApprovalStatus" OWNER TO gmhdb_owner;

--
-- Name: enum_Requests_status; Type: TYPE; Schema: public; Owner: gmhdb_owner
--

CREATE TYPE public."enum_Requests_status" AS ENUM (
    'pending',
    'approved',
    'rejected',
    'paid'
);


ALTER TYPE public."enum_Requests_status" OWNER TO gmhdb_owner;

--
-- Name: enum_Users_employeeType; Type: TYPE; Schema: public; Owner: gmhdb_owner
--

CREATE TYPE public."enum_Users_employeeType" AS ENUM (
    'staff',
    'contract'
);


ALTER TYPE public."enum_Users_employeeType" OWNER TO gmhdb_owner;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: Circulars; Type: TABLE; Schema: public; Owner: gmhdb_owner
--

CREATE TABLE public."Circulars" (
    id integer NOT NULL,
    title character varying(255) NOT NULL,
    description text NOT NULL,
    "targetType" public."enum_Circulars_targetType" NOT NULL,
    "targetId" integer,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public."Circulars" OWNER TO gmhdb_owner;

--
-- Name: Circulars_id_seq; Type: SEQUENCE; Schema: public; Owner: gmhdb_owner
--

CREATE SEQUENCE public."Circulars_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public."Circulars_id_seq" OWNER TO gmhdb_owner;

--
-- Name: Circulars_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: gmhdb_owner
--

ALTER SEQUENCE public."Circulars_id_seq" OWNED BY public."Circulars".id;


--
-- Name: DailyStats; Type: TABLE; Schema: public; Owner: gmhdb_owner
--

CREATE TABLE public."DailyStats" (
    id integer NOT NULL,
    date date NOT NULL,
    "totalEmployees" integer DEFAULT 0,
    "totalRejectedRequests" integer DEFAULT 0,
    "totalApprovedRequests" integer DEFAULT 0,
    "totalCirculars" integer DEFAULT 0,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public."DailyStats" OWNER TO gmhdb_owner;

--
-- Name: DailyStats_id_seq; Type: SEQUENCE; Schema: public; Owner: gmhdb_owner
--

CREATE SEQUENCE public."DailyStats_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public."DailyStats_id_seq" OWNER TO gmhdb_owner;

--
-- Name: DailyStats_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: gmhdb_owner
--

ALTER SEQUENCE public."DailyStats_id_seq" OWNED BY public."DailyStats".id;


--
-- Name: Departments; Type: TABLE; Schema: public; Owner: gmhdb_owner
--

CREATE TABLE public."Departments" (
    id integer NOT NULL,
    name character varying(255) NOT NULL,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public."Departments" OWNER TO gmhdb_owner;

--
-- Name: Departments_id_seq; Type: SEQUENCE; Schema: public; Owner: gmhdb_owner
--

CREATE SEQUENCE public."Departments_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public."Departments_id_seq" OWNER TO gmhdb_owner;

--
-- Name: Departments_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: gmhdb_owner
--

ALTER SEQUENCE public."Departments_id_seq" OWNED BY public."Departments".id;


--
-- Name: Requests; Type: TABLE; Schema: public; Owner: gmhdb_owner
--

CREATE TABLE public."Requests" (
    id integer NOT NULL,
    "itemName" character varying(255) NOT NULL,
    "itemDescription" text NOT NULL,
    amount double precision NOT NULL,
    "dateNeeded" timestamp with time zone NOT NULL,
    "imageUrl" character varying(255),
    status public."enum_Requests_status" DEFAULT 'pending'::public."enum_Requests_status",
    "userId" integer NOT NULL,
    "departmentId" integer,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
    "hodApprovalStatus" public."enum_Requests_hodApprovalStatus" DEFAULT 'pending'::public."enum_Requests_hodApprovalStatus" NOT NULL,
    "cooApprovalStatus" public."enum_Requests_cooApprovalStatus" DEFAULT 'pending'::public."enum_Requests_cooApprovalStatus" NOT NULL,
    "mdApprovalStatus" public."enum_Requests_mdApprovalStatus" DEFAULT 'pending'::public."enum_Requests_mdApprovalStatus" NOT NULL,
    "accountStatus" public."enum_Requests_accountStatus" DEFAULT 'pending'::public."enum_Requests_accountStatus" NOT NULL,
    "finalStatus" public."enum_Requests_finalStatus" DEFAULT 'pending'::public."enum_Requests_finalStatus" NOT NULL,
    "roleId" integer NOT NULL,
    "cfoApprovalStatus" public."enum_Requests_cfoApprovalStatus" DEFAULT 'pending'::public."enum_Requests_cfoApprovalStatus",
    comment character varying(255)
);


ALTER TABLE public."Requests" OWNER TO gmhdb_owner;

--
-- Name: Requests_id_seq; Type: SEQUENCE; Schema: public; Owner: gmhdb_owner
--

CREATE SEQUENCE public."Requests_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public."Requests_id_seq" OWNER TO gmhdb_owner;

--
-- Name: Requests_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: gmhdb_owner
--

ALTER SEQUENCE public."Requests_id_seq" OWNED BY public."Requests".id;


--
-- Name: Roles; Type: TABLE; Schema: public; Owner: gmhdb_owner
--

CREATE TABLE public."Roles" (
    id integer NOT NULL,
    name character varying(255) NOT NULL,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public."Roles" OWNER TO gmhdb_owner;

--
-- Name: Roles_id_seq; Type: SEQUENCE; Schema: public; Owner: gmhdb_owner
--

CREATE SEQUENCE public."Roles_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public."Roles_id_seq" OWNER TO gmhdb_owner;

--
-- Name: Roles_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: gmhdb_owner
--

ALTER SEQUENCE public."Roles_id_seq" OWNED BY public."Roles".id;


--
-- Name: SequelizeMeta; Type: TABLE; Schema: public; Owner: gmhdb_owner
--

CREATE TABLE public."SequelizeMeta" (
    name character varying(255) NOT NULL
);


ALTER TABLE public."SequelizeMeta" OWNER TO gmhdb_owner;

--
-- Name: Users; Type: TABLE; Schema: public; Owner: gmhdb_owner
--

CREATE TABLE public."Users" (
    id integer NOT NULL,
    "firstName" character varying(255) NOT NULL,
    surname character varying(255) NOT NULL,
    email character varying(255) NOT NULL,
    password character varying(255) NOT NULL,
    "departmentId" integer,
    "roleId" integer,
    "employeeType" public."enum_Users_employeeType" NOT NULL,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public."Users" OWNER TO gmhdb_owner;

--
-- Name: Users_id_seq; Type: SEQUENCE; Schema: public; Owner: gmhdb_owner
--

CREATE SEQUENCE public."Users_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public."Users_id_seq" OWNER TO gmhdb_owner;

--
-- Name: Users_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: gmhdb_owner
--

ALTER SEQUENCE public."Users_id_seq" OWNED BY public."Users".id;


--
-- Name: Circulars id; Type: DEFAULT; Schema: public; Owner: gmhdb_owner
--

ALTER TABLE ONLY public."Circulars" ALTER COLUMN id SET DEFAULT nextval('public."Circulars_id_seq"'::regclass);


--
-- Name: DailyStats id; Type: DEFAULT; Schema: public; Owner: gmhdb_owner
--

ALTER TABLE ONLY public."DailyStats" ALTER COLUMN id SET DEFAULT nextval('public."DailyStats_id_seq"'::regclass);


--
-- Name: Departments id; Type: DEFAULT; Schema: public; Owner: gmhdb_owner
--

ALTER TABLE ONLY public."Departments" ALTER COLUMN id SET DEFAULT nextval('public."Departments_id_seq"'::regclass);


--
-- Name: Requests id; Type: DEFAULT; Schema: public; Owner: gmhdb_owner
--

ALTER TABLE ONLY public."Requests" ALTER COLUMN id SET DEFAULT nextval('public."Requests_id_seq"'::regclass);


--
-- Name: Roles id; Type: DEFAULT; Schema: public; Owner: gmhdb_owner
--

ALTER TABLE ONLY public."Roles" ALTER COLUMN id SET DEFAULT nextval('public."Roles_id_seq"'::regclass);


--
-- Name: Users id; Type: DEFAULT; Schema: public; Owner: gmhdb_owner
--

ALTER TABLE ONLY public."Users" ALTER COLUMN id SET DEFAULT nextval('public."Users_id_seq"'::regclass);


--
-- Data for Name: Circulars; Type: TABLE DATA; Schema: public; Owner: gmhdb_owner
--

COPY public."Circulars" (id, title, description, "targetType", "targetId", "createdAt", "updatedAt") FROM stdin;
1	Company-wide Meeting	A mandatory meeting for all staff to discuss the upcoming changes to the company policies.	all	\N	2024-08-25 19:37:54.544+00	2024-08-25 19:37:54.544+00
2	Department Budget Review	The Finance Department is requested to submit the budget review for the current quarter.	department	1	2024-08-25 19:37:54.544+00	2024-08-25 19:37:54.544+00
3	Special Project Assignment	This is a special project assignment for specific members. Please check your email for details.	specific	2	2024-08-25 19:37:54.544+00	2024-08-25 19:37:54.544+00
4	New Health and Safety Regulations	All staff are required to familiarize themselves with the new health and safety regulations.	all	\N	2024-08-25 19:37:54.544+00	2024-08-25 19:37:54.544+00
5	Team Building Event	The HR Department is organizing a team building event. All department members are invited.	department	3	2024-08-25 19:37:54.544+00	2024-08-25 19:37:54.544+00
\.


--
-- Data for Name: DailyStats; Type: TABLE DATA; Schema: public; Owner: gmhdb_owner
--

COPY public."DailyStats" (id, date, "totalEmployees", "totalRejectedRequests", "totalApprovedRequests", "totalCirculars", "createdAt", "updatedAt") FROM stdin;
1	2024-08-20	50	3	10	2	2024-08-25 19:37:55.463+00	2024-08-25 19:37:55.463+00
2	2024-08-21	52	1	15	3	2024-08-25 19:37:55.463+00	2024-08-25 19:37:55.463+00
3	2024-08-22	53	2	12	4	2024-08-25 19:37:55.463+00	2024-08-25 19:37:55.463+00
4	2024-08-23	54	4	14	5	2024-08-25 19:37:55.463+00	2024-08-25 19:37:55.463+00
5	2024-08-24	55	0	20	6	2024-08-25 19:37:55.463+00	2024-08-25 19:37:55.463+00
\.


--
-- Data for Name: Departments; Type: TABLE DATA; Schema: public; Owner: gmhdb_owner
--

COPY public."Departments" (id, name, "createdAt", "updatedAt") FROM stdin;
1	ICT	2024-08-25 19:37:53.328+00	2024-08-25 19:37:53.328+00
2	Executive	2024-08-25 19:37:53.328+00	2024-08-25 19:37:53.328+00
3	Account	2024-08-25 19:37:53.328+00	2024-08-25 19:37:53.328+00
4	Media	2024-08-27 03:46:36.304+00	2024-08-27 03:46:36.304+00
5	Project	2024-09-02 18:30:48.447+00	2024-09-02 18:30:48.447+00
6	Logistics	2024-09-05 18:00:28.724+00	2024-09-05 18:00:28.724+00
\.


--
-- Data for Name: Requests; Type: TABLE DATA; Schema: public; Owner: gmhdb_owner
--

COPY public."Requests" (id, "itemName", "itemDescription", amount, "dateNeeded", "imageUrl", status, "userId", "departmentId", "createdAt", "updatedAt", "hodApprovalStatus", "cooApprovalStatus", "mdApprovalStatus", "accountStatus", "finalStatus", "roleId", "cfoApprovalStatus", comment) FROM stdin;
1	New Laptop	Requesting a new laptop for development work	1500	2024-08-25 19:37:55.005+00	https://i.pcmag.com/imagery/roundups/07ml3nh3QrzTLZ9UycfQQB2-52..v1696534815.jpg	pending	1	2	2024-08-25 19:37:55.005+00	2024-08-25 19:37:55.005+00	pending	pending	pending	pending	pending	1	pending	\N
2	Office Chair	Requesting a new office chair for comfort	300	2024-08-25 19:37:55.005+00		pending	2	1	2024-08-25 19:37:55.005+00	2024-08-25 19:37:55.005+00	pending	pending	pending	pending	pending	1	pending	\N
20	laptop Charger	Ma abeg o this charger i can work abegoooooooooooooooooooooooo	200000	2024-09-04 00:00:00+00	https://res.cloudinary.com/dvvdrvodh/image/upload/v1725529984/gmh/ujc2ovfglbgvtceopgyw.jpg	pending	28	4	2024-09-05 09:53:05.57+00	2024-09-05 10:08:20.993+00	approved	approved	approved	paid	approved	5	approved	 by Account HOD
19	40 Cylinder	hbsbbybusbb yhibis hbijs	3560000	2024-09-07 00:00:00+00	https://res.cloudinary.com/dvvdrvodh/image/upload/v1725493329/gmh/l32u03cmpd2yfuzdassh.jpg	pending	23	4	2024-09-04 23:42:09.685+00	2024-09-05 03:13:15.324+00	approved	approved	approved	paid	approved	5	approved	allow all by Account HOD
3	Bag	Abag for now	25000	2019-12-06 23:00:00+00	\N	pending	4	1	2024-08-27 06:27:12.634+00	2024-08-27 06:27:12.634+00	pending	pending	pending	pending	pending	1	pending	\N
4	2 Houses	Two houses for rent	50000	2024-08-31 00:00:00+00	\N	pending	4	1	2024-08-30 10:02:14.772+00	2024-08-30 10:02:14.772+00	pending	pending	pending	pending	pending	1	pending	\N
5	2 Flats	Two flat for rent	50000	2024-08-31 00:00:00+00	\N	pending	4	1	2024-08-30 10:03:01.966+00	2024-08-30 10:03:01.966+00	pending	pending	pending	pending	pending	1	pending	\N
6	2 big rest	Two flat for rent for rest	50000	2024-08-31 00:00:00+00	\N	pending	4	1	2024-08-30 10:57:55.704+00	2024-08-30 10:57:55.704+00	pending	pending	pending	pending	pending	1	pending	\N
7	chalk	Request made by staff	10	2024-08-03 00:00:00+00	\N	pending	4	1	2024-08-30 11:02:12.893+00	2024-08-30 11:02:12.893+00	pending	pending	pending	pending	pending	1	pending	\N
8	Formular 1	kjhbhb bhbhjnj jnjbnjbnjnbjnj njnjnnkjk jnjjjn gvgg bguj	1000000	2024-09-04 00:00:00+00	https://res.cloudinary.com/dvvdrvodh/image/upload/v1725174561/gmh/gc42qi8twdsokggke8cb.png	pending	4	1	2024-09-01 07:09:21.842+00	2024-09-01 07:09:21.842+00	pending	pending	pending	pending	pending	1	pending	\N
9	Formular 1	kjhbhb bhbhjnj jnjbnjbnjnbjnj njnjnnkjk jnjjjn gvgg bguj	1000000	2024-09-04 00:00:00+00	https://res.cloudinary.com/dvvdrvodh/image/upload/v1725175083/gmh/to7hvjl68yv5lldwhreq.png	pending	4	1	2024-09-01 07:18:04.377+00	2024-09-01 07:18:04.377+00	pending	pending	pending	pending	pending	1	pending	\N
10	Formular 1	jbhbhjb jnjnjnjkrg jnjnjr jnjnjn jnjnjnr jnjnjgjnjer njnjekr	1000000	2024-09-04 00:00:00+00	https://res.cloudinary.com/dvvdrvodh/image/upload/v1725289925/gmh/lx3vuoqthicyn8bgpp2m.png	pending	13	1	2024-09-02 15:12:06.055+00	2024-09-02 15:12:06.055+00	pending	pending	pending	pending	pending	1	pending	\N
11	10 bags of cement	jkhbhjbsd hbdsjbjkbdjkf jhnjkdbnkjdv	1200000	2024-09-05 00:00:00+00	\N	pending	13	1	2024-09-02 15:46:37.92+00	2024-09-02 15:46:37.92+00	pending	pending	pending	pending	pending	1	pending	\N
12	Formular 1	mhbhbjh dbjhbdf njbnjkfd jnbdjfd	100	2024-09-06 00:00:00+00	https://res.cloudinary.com/dvvdrvodh/image/upload/v1725292032/gmh/f0j2ruku3ldb8nipcosz.png	pending	13	1	2024-09-02 15:47:13.348+00	2024-09-02 15:47:13.348+00	pending	pending	pending	pending	pending	1	pending	\N
13	Books	Books Organisation	12000	2026-03-24 00:00:00+00	https://res.cloudinary.com/dvvdrvodh/image/upload/v1725295094/gmh/lhv3fhshegfrzqfltrur.jpg	pending	13	1	2024-09-02 16:38:15.153+00	2024-09-02 16:38:15.153+00	pending	pending	pending	pending	pending	1	pending	\N
18	Formular 1	jkdjnsjdknb snjnjsnd jnjnsd	100	2024-09-04 00:00:00+00	https://res.cloudinary.com/dvvdrvodh/image/upload/v1725388552/gmh/hlisfcmrzf0eohufrdls.jpg	pending	16	1	2024-09-03 18:35:52.736+00	2024-09-05 09:37:30.036+00	pending	rejected	pending	pending	pending	1	pending	not legit by COO
21	Time Clock	Hello	35467	2024-09-13 00:00:00+00	https://res.cloudinary.com/dvvdrvodh/image/upload/v1725531755/gmh/qwmvnjdh6msvhu0uyn0b.jpg	pending	29	4	2024-09-05 10:22:36.358+00	2024-09-05 10:27:01.948+00	approved	pending	pending	pending	pending	10	rejected	 by CFO
22	SAND	Sand at Site	120000	2024-09-20 00:00:00+00	https://res.cloudinary.com/dvvdrvodh/image/upload/v1725559810/gmh/xxafognwwb5xj9hgaz7z.jpg	pending	30	6	2024-09-05 18:10:11.349+00	2024-09-05 18:11:59.507+00	approved	pending	pending	pending	pending	13	pending	Make it fast by HOD
23	SAND truck	Sand Truck	1000000	2024-09-27 00:00:00+00	https://res.cloudinary.com/dvvdrvodh/image/upload/v1725560006/gmh/hymw9nit2y5fzuu99dve.pdf	pending	31	6	2024-09-05 18:13:27.282+00	2024-09-05 18:13:27.282+00	pending	pending	pending	pending	pending	10	pending	\N
\.


--
-- Data for Name: Roles; Type: TABLE DATA; Schema: public; Owner: gmhdb_owner
--

COPY public."Roles" (id, name, "createdAt", "updatedAt") FROM stdin;
1	ICT	2024-08-25 19:37:53.621+00	2024-08-25 19:37:53.621+00
3	MD	2024-08-25 19:37:53.621+00	2024-08-25 19:37:53.621+00
4	COO	2024-08-25 19:37:53.621+00	2024-08-25 19:37:53.621+00
5	Chief Graphics	2024-08-27 04:02:18.65+00	2024-08-27 04:02:18.65+00
6	Quantity Surveyor	2024-09-02 18:31:15.224+00	2024-09-02 18:31:15.224+00
10	HOD	2024-09-03 16:54:39.81+00	2024-09-03 16:54:39.81+00
11	CFO	2024-09-03 16:54:59.479+00	2024-09-03 16:54:59.479+00
12	Account HOD	2024-09-03 16:55:36.102+00	2024-09-03 16:55:36.102+00
13	Logistics Manager	2024-09-05 18:01:04.22+00	2024-09-05 18:01:04.22+00
\.


--
-- Data for Name: SequelizeMeta; Type: TABLE DATA; Schema: public; Owner: gmhdb_owner
--

COPY public."SequelizeMeta" (name) FROM stdin;
202408251000001-create-departments.js
202408251000002-create-roles.js
202408251000003-create-users.js
202408251000004-create-request-circular-schema.js
202408251000006-create-create-daily-stats.js
202408251000007-create-requests.js
20240831171843-update-request-imageUrl-to-file.js
20240901062030-update-change-request-file-to-imageUrl.js
20240901112531-add-request-approval-fields.js
20240901142742-add-roleId-to-requests.js
20240901145005-modify-roleId-to-not-null.js
202409012093510-add-cfo-approval-status-to-requests.js
20240903144246-add-comment-column-to-request.js
\.


--
-- Data for Name: Users; Type: TABLE DATA; Schema: public; Owner: gmhdb_owner
--

COPY public."Users" (id, "firstName", surname, email, password, "departmentId", "roleId", "employeeType", "createdAt", "updatedAt") FROM stdin;
1	John	Doe	john.doe@example.com	$2b$10$YtP1v5tWboH89bFsMXxXcuSyrZj9p3vD0nHwPuNibtw/ICnbU4EL6	1	1	staff	2024-08-25 19:37:54.21+00	2024-08-25 19:37:54.21+00
4	Promise	Nwachukwu	promise@gmail.com	hashed99	1	1	staff	2024-08-25 21:54:54.050501+00	2024-08-25 21:54:54.050501+00
10	Nwachukwu	Promise	nwachukwupgate99@gmail.com	$2a$10$L4tmdiwmx0KEz/bqRo96M.1h2VlqJ/M.lHJbGH8bqsljYRmKyWATO	1	1	staff	2024-08-30 05:51:26.205+00	2024-08-30 05:51:26.205+00
11	Chima	Elefue	elefuechima@gmail.com	$2a$10$MGGHXTqu0jj2lzmRS62C4OmpfzMj/6O0qOY7xU7zUJ5ubCjYj9O3S	1	1	staff	2024-08-30 06:11:22.996+00	2024-08-30 06:11:22.996+00
12	Chima	Elefue	chimyelefue@gmail.com	$2a$10$0aAk0xEkU/6bVp6pQvyBmekCXgOhNY9RLX4pVZT231OJ4TFOj39Ay	1	1	staff	2024-08-30 06:18:36.969+00	2024-08-30 06:18:36.969+00
13	Nwachukwu	Promise	realestate@gmail.com	$2a$10$GmhDDlqD0XmoCWWFufdSkuJyfuBRkwlHJHiGLeq8iJfFm1fk0jsxu	1	1	staff	2024-09-02 11:09:44.547+00	2024-09-02 11:09:44.547+00
2	Jane	Smith	jane.smith@example.com	$2b$10$iJSVuIOlsSMggapIkiDR.eOdb/HSZXdqRsb4xvDZ8x408ksejisAG	1	1	contract	2024-08-25 19:37:54.21+00	2024-08-25 19:37:54.21+00
3	Emily	Johnson	emily.johnson@example.com	$2b$10$wvuDSdaGmY7ehn3dGgEL/Os73VezdlUYUMYBsDteh2N3hjLIBeba2	1	1	staff	2024-08-25 19:37:54.21+00	2024-08-25 19:37:54.21+00
5	Fraser	Willy	will@gmail.com	$2a$10$KVT6iOtSK57oTGEwxSfY2.5.sA1D0niEqY9RESngEalQsHDgslLIa	1	1	contract	2024-08-27 04:32:47.307+00	2024-08-27 04:32:47.307+00
14	Samuel	Adewumi	olawalesalami70@gmail.com	$2a$10$3eqOthmQnNUuN9FHFY7lEuzYAfdbiv20w54qkIzz/xVjOk1B6WaNS	1	1	staff	2024-09-02 18:32:27.908+00	2024-09-02 18:32:27.908+00
15	Adeola	Akintoye	gmhasset@gmail.com	$2a$10$yqCAKgf0ievv5TwKqOJ3VeOjJt9mMbOxJ958Yg3.3/.rIB0CLnQU2	1	1	staff	2024-09-02 18:34:48.596+00	2024-09-02 18:34:48.596+00
16	Esther	Ajulo	est@gmail.com	$2a$10$41UEE.TzsWkl8Q3ZDNo02uVdTe52Brvuh6pn2INkgRrnZRaxpCuBi	1	1	staff	2024-09-02 19:13:19.467+00	2024-09-02 19:13:19.467+00
17	Tife	Kuyebi	tife@gmail.com	$2a$10$JFJ8WGyoWejqylh3dXMB6uU.DWrdjP1C0npkHBEK3TOgxZ9A8V0VC	1	1	staff	2024-09-03 10:11:16.486+00	2024-09-03 10:11:16.486+00
18	Anu	Anu	anu@gmail.com	$2a$10$.JovjgrHuR.4wTbisj/EgOOb5ws66D3OeYyqg3xmAWnmJVWWPDM0m	1	1	staff	2024-09-03 10:12:14.382+00	2024-09-03 10:12:14.382+00
19	Modupe	Sonola	modupe@gmail.com	$2a$10$/qAcqlmx/Sx3wyHh.x3/LOPoAgYZ.GOIXDCNRtFMJvA6ivLA6cPC2	1	1	staff	2024-09-03 10:16:24.494+00	2024-09-03 10:16:24.494+00
20	Ola	Gmh	ola@gmail.com	$2a$10$xwQsGqYi7n9PzB4SOiEmSO1uOYQd/DM.FKTMaFtJdyX6YW61MPMqG	4	10	staff	2024-09-03 18:07:04.625+00	2024-09-03 18:07:04.625+00
21	Micheal	O	mic@gmail.com	$2a$10$8/KgKdbsgT/eWXtZ1ixmpugb1XHM3Ct9hJV2CLScxItW0cyNZJNUS	4	5	staff	2024-09-03 18:17:50.786+00	2024-09-03 18:17:50.786+00
22	Susan	Hero	sus@gmail.com	$2a$10$9kSyNzXw5ESwdtqD1TOl/.OfmYnuD1e1lkmv8YKzhIW97gPfidlRC	4	10	staff	2024-09-04 23:37:33.491+00	2024-09-04 23:37:33.491+00
23	Memphis	Depay	memp@gmail.com	$2a$10$1r2a8RyM3zYfA3KZSSr0heywKYXiLshQ39NhwOlj3MsK2GctGh7Ki	4	5	staff	2024-09-04 23:39:53.134+00	2024-09-04 23:39:53.134+00
24	Salami	Moses	mos@gmail.com	$2a$10$.P5Tmk/D81Pw79nAEk9UZ.bzffqS7XxOwmhgEMiC9uhE9hl.61lPq	2	11	staff	2024-09-05 00:59:01.315+00	2024-09-05 00:59:01.315+00
25	Saturn	Malopue	satu@gmail.com	$2a$10$sQSvk5mId.GrfeJ88zw0y.sIeui9xtzhqp0ojDYXxjXcWVzOFgVQa	2	4	staff	2024-09-05 03:04:26.283+00	2024-09-05 03:04:26.283+00
26	naib	main	mani@gmail.com	$2a$10$5J2XVWouLBppFtfdJ.4W2OwYOa/67K9mF8XTm7JlAjOfOoJ2gO5OC	2	3	staff	2024-09-05 03:06:11.367+00	2024-09-05 03:06:11.367+00
27	Asa	money	Asa@gmail.com	$2a$10$86bRta3rO/qYoP8rFkfcMu8unqb27/PDHiOrDnfq4PVwz6cFIPWp2	3	12	staff	2024-09-05 03:11:51.95+00	2024-09-05 03:11:51.95+00
28	Azeez	All rounder	azeez@gmail.com	$2a$10$U2qicsLDqyMY/JcWjN0hFeDvpM35wcRJ3oWfQ8Mp/rrRxyE3IF72m	4	5	staff	2024-09-05 09:44:19.165+00	2024-09-05 09:44:19.165+00
29	Moyo	Girl	moyo@gmail.com	$2a$10$baMYMS4dkfh8fgqCPUymZuNEt/L/GJubCZWAmxEvsBMe.KpGXmm7e	4	10	staff	2024-09-05 09:47:28.697+00	2024-09-05 09:47:28.697+00
30	Samson	Log	sam@gmail.com	$2a$10$q7/37YJRTR2qGFl1026TzekxZK0JQbJz6mtq7JcF0frhDArMJXxWK	6	13	staff	2024-09-05 18:01:37.186+00	2024-09-05 18:01:37.186+00
31	Dele	log	dele@gmail.com	$2a$10$BWcmePROV04sX8gw5lmIXOa7RzeFUmXdJL4endqDyMa9MZgxrb0X2	6	10	staff	2024-09-05 18:02:10.163+00	2024-09-05 18:02:10.163+00
32	Olawale	Salami	olawale@gmhluxury.com	$2a$10$sDPWg0OMeX2gqtN7YVreaOrB0yPweNLqy.HLRgt4lOODJqQglwcMm	1	1	staff	2024-09-06 07:33:27.723+00	2024-09-06 07:33:27.723+00
\.


--
-- Name: Circulars_id_seq; Type: SEQUENCE SET; Schema: public; Owner: gmhdb_owner
--

SELECT pg_catalog.setval('public."Circulars_id_seq"', 5, true);


--
-- Name: DailyStats_id_seq; Type: SEQUENCE SET; Schema: public; Owner: gmhdb_owner
--

SELECT pg_catalog.setval('public."DailyStats_id_seq"', 5, true);


--
-- Name: Departments_id_seq; Type: SEQUENCE SET; Schema: public; Owner: gmhdb_owner
--

SELECT pg_catalog.setval('public."Departments_id_seq"', 6, true);


--
-- Name: Requests_id_seq; Type: SEQUENCE SET; Schema: public; Owner: gmhdb_owner
--

SELECT pg_catalog.setval('public."Requests_id_seq"', 23, true);


--
-- Name: Roles_id_seq; Type: SEQUENCE SET; Schema: public; Owner: gmhdb_owner
--

SELECT pg_catalog.setval('public."Roles_id_seq"', 13, true);


--
-- Name: Users_id_seq; Type: SEQUENCE SET; Schema: public; Owner: gmhdb_owner
--

SELECT pg_catalog.setval('public."Users_id_seq"', 32, true);


--
-- Name: Circulars Circulars_pkey; Type: CONSTRAINT; Schema: public; Owner: gmhdb_owner
--

ALTER TABLE ONLY public."Circulars"
    ADD CONSTRAINT "Circulars_pkey" PRIMARY KEY (id);


--
-- Name: DailyStats DailyStats_date_key; Type: CONSTRAINT; Schema: public; Owner: gmhdb_owner
--

ALTER TABLE ONLY public."DailyStats"
    ADD CONSTRAINT "DailyStats_date_key" UNIQUE (date);


--
-- Name: DailyStats DailyStats_pkey; Type: CONSTRAINT; Schema: public; Owner: gmhdb_owner
--

ALTER TABLE ONLY public."DailyStats"
    ADD CONSTRAINT "DailyStats_pkey" PRIMARY KEY (id);


--
-- Name: Departments Departments_name_key; Type: CONSTRAINT; Schema: public; Owner: gmhdb_owner
--

ALTER TABLE ONLY public."Departments"
    ADD CONSTRAINT "Departments_name_key" UNIQUE (name);


--
-- Name: Departments Departments_pkey; Type: CONSTRAINT; Schema: public; Owner: gmhdb_owner
--

ALTER TABLE ONLY public."Departments"
    ADD CONSTRAINT "Departments_pkey" PRIMARY KEY (id);


--
-- Name: Requests Requests_pkey; Type: CONSTRAINT; Schema: public; Owner: gmhdb_owner
--

ALTER TABLE ONLY public."Requests"
    ADD CONSTRAINT "Requests_pkey" PRIMARY KEY (id);


--
-- Name: Roles Roles_name_key; Type: CONSTRAINT; Schema: public; Owner: gmhdb_owner
--

ALTER TABLE ONLY public."Roles"
    ADD CONSTRAINT "Roles_name_key" UNIQUE (name);


--
-- Name: Roles Roles_pkey; Type: CONSTRAINT; Schema: public; Owner: gmhdb_owner
--

ALTER TABLE ONLY public."Roles"
    ADD CONSTRAINT "Roles_pkey" PRIMARY KEY (id);


--
-- Name: SequelizeMeta SequelizeMeta_pkey; Type: CONSTRAINT; Schema: public; Owner: gmhdb_owner
--

ALTER TABLE ONLY public."SequelizeMeta"
    ADD CONSTRAINT "SequelizeMeta_pkey" PRIMARY KEY (name);


--
-- Name: Users Users_email_key; Type: CONSTRAINT; Schema: public; Owner: gmhdb_owner
--

ALTER TABLE ONLY public."Users"
    ADD CONSTRAINT "Users_email_key" UNIQUE (email);


--
-- Name: Users Users_pkey; Type: CONSTRAINT; Schema: public; Owner: gmhdb_owner
--

ALTER TABLE ONLY public."Users"
    ADD CONSTRAINT "Users_pkey" PRIMARY KEY (id);


--
-- Name: Requests Requests_departmentId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: gmhdb_owner
--

ALTER TABLE ONLY public."Requests"
    ADD CONSTRAINT "Requests_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES public."Departments"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: Requests Requests_roleId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: gmhdb_owner
--

ALTER TABLE ONLY public."Requests"
    ADD CONSTRAINT "Requests_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES public."Roles"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: Requests Requests_roleId_fkey1; Type: FK CONSTRAINT; Schema: public; Owner: gmhdb_owner
--

ALTER TABLE ONLY public."Requests"
    ADD CONSTRAINT "Requests_roleId_fkey1" FOREIGN KEY ("roleId") REFERENCES public."Roles"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: Requests Requests_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: gmhdb_owner
--

ALTER TABLE ONLY public."Requests"
    ADD CONSTRAINT "Requests_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."Users"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Users Users_departmentId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: gmhdb_owner
--

ALTER TABLE ONLY public."Users"
    ADD CONSTRAINT "Users_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES public."Departments"(id);


--
-- Name: Users Users_roleId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: gmhdb_owner
--

ALTER TABLE ONLY public."Users"
    ADD CONSTRAINT "Users_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES public."Roles"(id);


--
-- Name: DEFAULT PRIVILEGES FOR SEQUENCES; Type: DEFAULT ACL; Schema: public; Owner: cloud_admin
--

ALTER DEFAULT PRIVILEGES FOR ROLE cloud_admin IN SCHEMA public GRANT ALL ON SEQUENCES TO neon_superuser WITH GRANT OPTION;


--
-- Name: DEFAULT PRIVILEGES FOR TABLES; Type: DEFAULT ACL; Schema: public; Owner: cloud_admin
--

ALTER DEFAULT PRIVILEGES FOR ROLE cloud_admin IN SCHEMA public GRANT ALL ON TABLES TO neon_superuser WITH GRANT OPTION;


--
-- PostgreSQL database dump complete
--

