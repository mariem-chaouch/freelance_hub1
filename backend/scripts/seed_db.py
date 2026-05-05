import sys
from datetime import datetime, timedelta
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[1]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from app import create_app
from app.extensions import bcrypt
from app.models import (
    Category,
    Conversation,
    Feedback,
    FreelancerProfile,
    Gig,
    LastMessage,
    Message,
    Offer,
    Product,
    Proposal,
    Purchase,
    Report,
    User,
)


DEFAULT_PASSWORD = "123456"


def upsert_user(nom: str, prenom: str, email: str, role: str, password: str = DEFAULT_PASSWORD):
    user = User.objects(email=email).first()
    hashed_password = bcrypt.generate_password_hash(password).decode("utf-8")

    if user:
        user.nom = nom
        user.prenom = prenom
        user.role = role
        user.status = "active"
        user.password = hashed_password
        user.save()
        return user

    return User(
        nom=nom,
        prenom=prenom,
        email=email,
        password=hashed_password,
        role=role,
        status="active",
    ).save()


def upsert_category(name: str, description: str):
    category = Category.objects(name=name).first()
    if category:
        category.description = description
        category.save()
        return category

    return Category(name=name, description=description).save()


def upsert_freelancer_profile(
    user,
    bio: str,
    skills: list[str],
    cv_url: str,
    portfolio_links: list[str],
    validation_status: str = "approved",
):
    return FreelancerProfile.objects(user_id=user).modify(
        upsert=True,
        new=True,
        set__bio=bio,
        set__skills=skills,
        set__cvUrl=cv_url,
        set__portfolioLinks=portfolio_links,
        set__validationStatus=validation_status,
        set_on_insert__user_id=user,
    )


def upsert_gig(
    freelancer,
    title: str,
    description: str,
    price: float,
    tags: list[str],
    categories: list[Category],
    status: str = "approved",
):
    gig = Gig.objects(title=title, freelancer_id=freelancer).first()
    if gig:
        gig.description = description
        gig.price = price
        gig.tags = tags
        gig.category_ids = categories
        gig.status = status
        gig.updatedAt = datetime.utcnow()
        gig.save()
        return gig

    return Gig(
        freelancer_id=freelancer,
        title=title,
        description=description,
        price=price,
        tags=tags,
        category_ids=categories,
        status=status,
    ).save()


def upsert_product(
    freelancer,
    title: str,
    description: str,
    version: str,
    license_name: str,
    price: float,
    file_url: str,
    tags: list[str],
    categories: list[Category],
    status: str = "approved",
):
    product = Product.objects(title=title, freelancer_id=freelancer).first()
    if product:
        product.description = description
        product.version = version
        product.license = license_name
        product.price = price
        product.fileUrl = file_url
        product.tags = tags
        product.category_ids = categories
        product.status = status
        product.updatedAt = datetime.utcnow()
        product.save()
        return product

    return Product(
        freelancer_id=freelancer,
        title=title,
        description=description,
        version=version,
        license=license_name,
        price=price,
        fileUrl=file_url,
        tags=tags,
        category_ids=categories,
        status=status,
    ).save()


def upsert_offer(client, title: str, description: str, budget: float, deadline_days: int, status: str = "open"):
    offer = Offer.objects(title=title, client_id=client).first()
    deadline = datetime.utcnow() + timedelta(days=deadline_days)

    if offer:
        offer.description = description
        offer.budget = budget
        offer.deadline = deadline
        offer.status = status
        offer.updatedAt = datetime.utcnow()
        offer.save()
        return offer

    return Offer(
        client_id=client,
        title=title,
        description=description,
        budget=budget,
        deadline=deadline,
        status=status,
    ).save()


def upsert_proposal(offer, freelancer, amount: float, message: str, status: str = "en_attente"):
    proposal = Proposal.objects(offer_id=offer, freelancer_id=freelancer).first()
    if proposal:
        proposal.amount = amount
        proposal.message = message
        proposal.status = status
        proposal.updatedAt = datetime.utcnow()
        proposal.save()
        return proposal

    return Proposal(
        offer_id=offer,
        freelancer_id=freelancer,
        amount=amount,
        message=message,
        status=status,
    ).save()


def upsert_conversation(client, freelancer, offer=None, proposal=None, gig=None, seed_messages: list[tuple] | None = None):
    conversation = Conversation.objects(offer_id=offer, proposal_id=proposal, gig_id=gig).first()
    if not conversation:
        last_sender, last_content = seed_messages[-1] if seed_messages else (freelancer, "Bonjour")
        conversation = Conversation(
            participants=[client, freelancer],
            offer_id=offer,
            proposal_id=proposal,
            gig_id=gig,
            lastMessage=LastMessage(sender_id=last_sender, content=last_content),
        ).save()

    if seed_messages and Message.objects(conversation_id=conversation).count() == 0:
        for sender, content in seed_messages:
            Message(
                conversation_id=conversation,
                sender_id=sender,
                content=content,
                type="text",
                isRead=False,
            ).save()

    return conversation


def upsert_purchase(client, product, amount: float, download_url: str):
    purchase = Purchase.objects(client_id=client, product_id=product).first()
    if purchase:
        purchase.amount = amount
        purchase.downloadUrl = download_url
        purchase.save()
        return purchase

    return Purchase(
        client_id=client,
        product_id=product,
        amount=amount,
        downloadUrl=download_url,
    ).save()


def upsert_feedback(author, target_user=None, gig=None, product=None, comment: str = ""):
    feedback = Feedback.objects(
        user_id=author,
        target_user_id=target_user,
        gig_id=gig,
        product_id=product,
    ).first()

    if feedback:
        feedback.comment = comment
        feedback.save()
        return feedback

    return Feedback(
        user_id=author,
        target_user_id=target_user,
        gig_id=gig,
        product_id=product,
        comment=comment,
    ).save()


def seed():
    categories = {
        "web": upsert_category("Developpement Web", "Applications web, SaaS, dashboards et plateformes sur mesure."),
        "mobile": upsert_category("Developpement Mobile", "Applications Android, iOS et hybrides pour tous les usages."),
        "design": upsert_category("Design UI/UX", "Interfaces, design systems, prototypes et experiences utilisateur."),
        "marketing": upsert_category("Marketing Digital", "Strategies, contenus, acquisition et campagnes de croissance."),
        "ia": upsert_category("Intelligence Artificielle", "Automatisation, IA generative, agents et traitement intelligent."),
        "ecommerce": upsert_category("E-commerce", "Boutiques en ligne, tunnels de vente et experiences d'achat."),
        "data": upsert_category("Data & Analytics", "Tableaux de bord, reporting, pipelines et visualisation."),
        "branding": upsert_category("Branding & Identite", "Identite visuelle, univers de marque et assets de communication."),
    }

    clients = {
        "ben": upsert_user("Ben", "Salah", "client@freelancehub.com", "client"),
        "lina": upsert_user("Lina", "Trabelsi", "lina.client@freelancehub.com", "client"),
        "sarah": upsert_user("Sarah", "Mejri", "sarah.client@freelancehub.com", "client"),
        "karim": upsert_user("Karim", "Jebali", "karim.client@freelancehub.com", "client"),
        "ines": upsert_user("Ines", "Gharbi", "ines.client@freelancehub.com", "client"),
        "mehdi": upsert_user("Mehdi", "Karray", "mehdi.client@freelancehub.com", "client"),
        "rim": upsert_user("Rim", "Ayedi", "rim.client@freelancehub.com", "client"),
        "oussema": upsert_user("Oussema", "Bouazizi", "oussema.client@freelancehub.com", "client"),
    }

    freelancers = {
        "donia": upsert_user("Chaouch", "Donia", "donia@freelancehub.com", "freelancer"),
        "yassine": upsert_user("Mansour", "Yassine", "yassine@freelancehub.com", "freelancer"),
        "amira": upsert_user("Khelifi", "Amira", "amira@freelancehub.com", "freelancer"),
        "rayen": upsert_user("Ferjani", "Rayen", "rayen@freelancehub.com", "freelancer"),
        "nour": upsert_user("Nour", "Brahmi", "nour@freelancehub.com", "freelancer"),
        "malek": upsert_user("Malek", "Saidi", "malek@freelancehub.com", "freelancer"),
        "aya": upsert_user("Aya", "Ben Romdhane", "aya@freelancehub.com", "freelancer"),
        "walid": upsert_user("Walid", "Cherif", "walid@freelancehub.com", "freelancer"),
        "sami": upsert_user("Sami", "Haddad", "sami@freelancehub.com", "freelancer"),
        "mariem": upsert_user("Mariem", "Tlili", "mariem@freelancehub.com", "freelancer"),
        "fares": upsert_user("Fares", "Zouari", "fares@freelancehub.com", "freelancer"),
    }

    admin = upsert_user("Admin", "System", "admin@freelancehub.com", "admin")

    upsert_freelancer_profile(
        freelancers["donia"],
        "Developpeuse full stack specialisee Angular, Ionic, Flask et experiences mobiles fluides.",
        ["Angular", "Ionic", "Flask", "MongoDB", "UX"],
        "/uploads/donia-cv.pdf",
        ["https://github.com/donia/demo-app", "https://behance.net/donia-ui"],
    )
    upsert_freelancer_profile(
        freelancers["yassine"],
        "Developpeur backend et architecte API pour SaaS, marketplaces et plateformes metier.",
        ["Python", "Flask", "MongoDB", "API", "Docker"],
        "/uploads/yassine-cv.pdf",
        ["https://github.com/yassine/api-marketplace"],
    )
    upsert_freelancer_profile(
        freelancers["amira"],
        "Designer produit et UI/UX avec une approche orientee conversion et coherence visuelle.",
        ["Figma", "UI Design", "UX Research", "Branding", "Design System"],
        "/uploads/amira-cv.pdf",
        ["https://dribbble.com/amira-showcase"],
    )
    upsert_freelancer_profile(
        freelancers["rayen"],
        "Specialiste no-code, automation et IA pour accelerer la mise en production des idees.",
        ["Automation", "Zapier", "OpenAI", "Prompting", "Analytics"],
        "/uploads/rayen-cv.pdf",
        ["https://github.com/rayen/automation-lab"],
    )
    upsert_freelancer_profile(
        freelancers["nour"],
        "Product designer orientee mobile avec forte attention aux micro-interactions et aux interfaces premium.",
        ["Product Design", "Figma", "Mobile UI", "Prototyping", "Design Audit"],
        "/uploads/nour-cv.pdf",
        ["https://behance.net/nour-mobile", "https://dribbble.com/nour-ui"],
    )
    upsert_freelancer_profile(
        freelancers["malek"],
        "Ingenieur full stack specialise plateformes e-commerce, paiements et optimisation de performance.",
        ["Node.js", "Flask", "Stripe", "React", "Performance"],
        "/uploads/malek-cv.pdf",
        ["https://github.com/malek/commerce-suite"],
    )
    upsert_freelancer_profile(
        freelancers["aya"],
        "Consultante contenu et marketing digital pour lancer, structurer et scaler une presence de marque.",
        ["SEO", "Content Strategy", "Copywriting", "Analytics", "Email Marketing"],
        "/uploads/aya-cv.pdf",
        ["https://aya-content.studio/cases"],
    )
    upsert_freelancer_profile(
        freelancers["walid"],
        "Freelance IA et data avec experience sur dashboards, automatisation interne et assistants metier.",
        ["Python", "DataViz", "OpenAI", "ETL", "Automation"],
        "/uploads/walid-cv.pdf",
        ["https://github.com/walid/ai-ops"],
        validation_status="pending",
    )
    upsert_freelancer_profile(
        freelancers["sami"],
        "Developpeur frontend expert en Angular, animations UI et interfaces d'applications SaaS.",
        ["Angular", "TypeScript", "SCSS", "Ionic", "Frontend Architecture"],
        "/uploads/sami-cv.pdf",
        ["https://github.com/sami/angular-studio"],
    )
    upsert_freelancer_profile(
        freelancers["mariem"],
        "Freelance branding et communication visuelle pour marques lifestyle, food et e-commerce.",
        ["Branding", "Illustration", "Social Media", "Packaging", "Figma"],
        "/uploads/mariem-cv.pdf",
        ["https://behance.net/mariem-brand"],
    )
    upsert_freelancer_profile(
        freelancers["fares"],
        "Ingenieur data et automatisation pour dashboards business, analyse ventes et reporting avance.",
        ["Power BI", "Python", "ETL", "Automation", "Data Analysis"],
        "/uploads/fares-cv.pdf",
        ["https://github.com/fares/data-pipelines"],
    )

    gigs = [
        upsert_gig(
            freelancers["donia"],
            "Creation d'application mobile Ionic",
            "Je developpe votre application mobile hybride avec Ionic, Angular et une architecture claire.",
            500,
            ["ionic", "mobile", "angular"],
            [categories["mobile"], categories["web"]],
        ),
        upsert_gig(
            freelancers["donia"],
            "Refonte UX pour application SaaS",
            "Refonte des parcours utilisateurs, wireframes et interface moderne pour votre produit SaaS.",
            420,
            ["ux", "saas", "figma"],
            [categories["design"], categories["web"]],
        ),
        upsert_gig(
            freelancers["yassine"],
            "API Flask + MongoDB pour marketplace",
            "Je construis un backend Flask propre avec MongoDB, auth et documentation API.",
            650,
            ["flask", "mongodb", "api"],
            [categories["web"], categories["data"]],
        ),
        upsert_gig(
            freelancers["yassine"],
            "Dashboard analytics sur mesure",
            "Creation de tableaux de bord metier avec indicateurs clairs et pipeline de donnees.",
            720,
            ["dashboard", "analytics", "reporting"],
            [categories["data"], categories["web"]],
        ),
        upsert_gig(
            freelancers["amira"],
            "Identite visuelle complete pour startup",
            "Conception de logo, palette, typographie et systeme visuel pour lancement de marque.",
            380,
            ["branding", "logo", "startup"],
            [categories["branding"], categories["design"]],
        ),
        upsert_gig(
            freelancers["amira"],
            "Design UI complet pour boutique e-commerce",
            "Maquettes mobiles et desktop pour une boutique en ligne elegante et rassurante.",
            460,
            ["ecommerce", "ui", "conversion"],
            [categories["design"], categories["ecommerce"]],
        ),
        upsert_gig(
            freelancers["rayen"],
            "Automatisation IA pour support client",
            "Mise en place de workflows IA et automatisations pour vos demandes support et FAQs.",
            540,
            ["ia", "automation", "support"],
            [categories["ia"], categories["marketing"]],
        ),
        upsert_gig(
            freelancers["rayen"],
            "Tunnel de vente automatise",
            "Creation d'un tunnel simple avec formulaires, relances et reporting automatise.",
            430,
            ["funnel", "automation", "crm"],
            [categories["marketing"], categories["ecommerce"]],
        ),
        upsert_gig(
            freelancers["nour"],
            "Audit UI mobile et recommandations premium",
            "Analyse complete de votre interface mobile avec priorites UX, captures annotees et recommandations actionnables.",
            260,
            ["mobile", "audit", "ui"],
            [categories["design"], categories["mobile"]],
        ),
        upsert_gig(
            freelancers["malek"],
            "Boutique e-commerce complete avec paiement",
            "Creation d'une boutique rapide avec catalogue, panier, paiement et tableau de bord commerçant.",
            950,
            ["ecommerce", "stripe", "fullstack"],
            [categories["ecommerce"], categories["web"]],
        ),
        upsert_gig(
            freelancers["aya"],
            "Strategie SEO et calendrier editorial",
            "Recherche mots-cles, plan de contenus et structure SEO pour votre site ou votre blog de marque.",
            310,
            ["seo", "content", "marketing"],
            [categories["marketing"], categories["branding"]],
        ),
        upsert_gig(
            freelancers["walid"],
            "Assistant IA metier pour equipe interne",
            "Prototype d'assistant IA branche a vos process internes pour repondre plus vite et mieux.",
            780,
            ["ai", "assistant", "workflow"],
            [categories["ia"], categories["data"]],
            status="pending",
        ),
        upsert_gig(
            freelancers["nour"],
            "Design system clair pour application SaaS",
            "Structuration de composants, tokens visuels et regles d'usage pour garder une interface coherente.",
            560,
            ["design-system", "saas", "figma"],
            [categories["design"], categories["web"]],
        ),
        upsert_gig(
            freelancers["malek"],
            "Refonte checkout et conversion e-commerce",
            "Optimisation du tunnel d'achat, du panier et des etapes de paiement pour reduire les abandons.",
            620,
            ["checkout", "conversion", "ecommerce"],
            [categories["ecommerce"], categories["marketing"]],
        ),
        upsert_gig(
            freelancers["sami"],
            "Interface admin Angular pour dashboard metier",
            "Creation d'un dashboard admin moderne avec filtres, tableaux et experience fluide sur mobile et desktop.",
            690,
            ["angular", "dashboard", "ui"],
            [categories["web"], categories["design"]],
        ),
        upsert_gig(
            freelancers["sami"],
            "Refonte visuelle complete d'application Ionic",
            "Je modernise votre application Ionic en gardant une coherence visuelle et une meilleure lisibilite mobile.",
            540,
            ["ionic", "mobile-ui", "scss"],
            [categories["mobile"], categories["design"]],
        ),
        upsert_gig(
            freelancers["mariem"],
            "Kit branding reseaux sociaux pour lancement",
            "Creation de visuels harmonises pour Instagram, Facebook, LinkedIn et campagnes sponsorisees.",
            340,
            ["branding", "social-media", "launch"],
            [categories["branding"], categories["marketing"]],
        ),
        upsert_gig(
            freelancers["fares"],
            "Pipeline de reporting ventes automatise",
            "Je mets en place un pipeline de donnees et un reporting automatise pour vos equipes commerciales.",
            760,
            ["etl", "reporting", "sales"],
            [categories["data"], categories["ia"]],
        ),
        upsert_gig(
            freelancers["fares"],
            "Nettoyage et visualisation de donnees business",
            "Nettoyage de donnees, consolidation de sources et creation de dashboards lisibles pour decision rapide.",
            520,
            ["data-cleaning", "dashboard", "analytics"],
            [categories["data"], categories["web"]],
        ),
    ]

    products = [
        upsert_product(
            freelancers["donia"],
            "Starter Kit Flask + Ionic",
            "Kit de demarrage complet pour projet mobile et backend.",
            "1.0.0",
            "MIT",
            49,
            "/files/starter-kit.zip",
            ["flask", "ionic", "starter-kit"],
            [categories["web"], categories["mobile"]],
        ),
        upsert_product(
            freelancers["donia"],
            "Template mobile de reservation",
            "Template Ionic pret a integrer pour reservation, paiement et espace client.",
            "1.2.0",
            "Commercial",
            39,
            "/files/template-reservation.zip",
            ["ionic", "booking", "template"],
            [categories["mobile"], categories["ecommerce"]],
        ),
        upsert_product(
            freelancers["yassine"],
            "Boilerplate API SaaS Flask",
            "Backend preconfigure avec auth JWT, roles, paiements et structure modulaire.",
            "2.1.0",
            "MIT",
            79,
            "/files/boilerplate-saas.zip",
            ["flask", "saas", "jwt"],
            [categories["web"], categories["data"]],
        ),
        upsert_product(
            freelancers["yassine"],
            "Pack dashboards MongoDB",
            "Exemples de dashboards et requetes optimises pour analytics produits.",
            "1.0.3",
            "Commercial",
            59,
            "/files/dashboard-pack.zip",
            ["mongodb", "dashboard", "analytics"],
            [categories["data"], categories["web"]],
        ),
        upsert_product(
            freelancers["amira"],
            "UI Kit e-commerce premium",
            "Composants Figma, pages paniers, fiches produit et tunnel d'achat.",
            "3.0.0",
            "Commercial",
            45,
            "/files/ui-kit-ecommerce.zip",
            ["figma", "ui-kit", "ecommerce"],
            [categories["design"], categories["ecommerce"]],
        ),
        upsert_product(
            freelancers["amira"],
            "Brand Pack startup moderne",
            "Pack complet avec logo, palette, posts reseaux sociaux et slides.",
            "1.4.0",
            "Commercial",
            35,
            "/files/brand-pack.zip",
            ["branding", "social-media", "startup"],
            [categories["branding"], categories["marketing"]],
        ),
        upsert_product(
            freelancers["rayen"],
            "Pack prompts service client",
            "Collection de prompts et workflows pour automatiser le support client.",
            "1.1.0",
            "MIT",
            29,
            "/files/prompt-pack.zip",
            ["openai", "support", "prompts"],
            [categories["ia"], categories["marketing"]],
        ),
        upsert_product(
            freelancers["rayen"],
            "Template automation CRM",
            "Scenario d'automatisation pour qualification, relance et suivi leads.",
            "2.0.0",
            "Commercial",
            55,
            "/files/crm-automation.zip",
            ["automation", "crm", "zapier"],
            [categories["marketing"], categories["data"]],
        ),
        upsert_product(
            freelancers["nour"],
            "Mobile UI Flow Pack",
            "Pack Figma avec parcours onboarding, dashboard et parametres pour applications mobiles.",
            "1.0.0",
            "Commercial",
            42,
            "/files/mobile-ui-flow-pack.zip",
            ["figma", "mobile", "ux"],
            [categories["design"], categories["mobile"]],
        ),
        upsert_product(
            freelancers["malek"],
            "E-commerce Checkout Components",
            "Bibliotheque de composants checkout et resume de commande prete a integrer.",
            "1.3.2",
            "Commercial",
            48,
            "/files/checkout-components.zip",
            ["checkout", "components", "ecommerce"],
            [categories["ecommerce"], categories["web"]],
        ),
        upsert_product(
            freelancers["aya"],
            "Pack templates emailing conversion",
            "Sequences d'emails, relances panier et newsletters pour boutiques et SaaS.",
            "2.0.1",
            "MIT",
            27,
            "/files/emailing-pack.zip",
            ["emailing", "crm", "copywriting"],
            [categories["marketing"], categories["ecommerce"]],
        ),
        upsert_product(
            freelancers["walid"],
            "Kit dashboard IA interne",
            "Pack de tableaux de bord et widgets pour suivre prompts, usage et automatisations IA.",
            "0.9.0",
            "Commercial",
            67,
            "/files/ai-dashboard-kit.zip",
            ["dashboard", "ai", "analytics"],
            [categories["ia"], categories["data"]],
            status="pending",
        ),
        upsert_product(
            freelancers["amira"],
            "Social Media Brand Scenes",
            "Mockups et scenes social media pour mettre en avant une marque de facon coherente.",
            "1.1.0",
            "Commercial",
            32,
            "/files/social-brand-scenes.zip",
            ["branding", "social", "mockup"],
            [categories["branding"], categories["marketing"]],
        ),
        upsert_product(
            freelancers["yassine"],
            "API Auth Roles Starter",
            "Base backend avec authentification, roles, notifications et structure modulaire.",
            "1.5.0",
            "MIT",
            64,
            "/files/api-auth-roles.zip",
            ["auth", "roles", "backend"],
            [categories["web"], categories["data"]],
        ),
        upsert_product(
            freelancers["sami"],
            "Admin Dashboard UI Pack",
            "Pack Angular UI pour dashboards admin avec cartes KPI, tableaux et filtres reutilisables.",
            "1.0.0",
            "Commercial",
            52,
            "/files/admin-dashboard-ui-pack.zip",
            ["angular", "dashboard", "admin-ui"],
            [categories["web"], categories["design"]],
        ),
        upsert_product(
            freelancers["mariem"],
            "Brand Launch Social Pack",
            "Templates carrousels, stories et annonces de lancement pour marques digitales.",
            "1.2.0",
            "Commercial",
            31,
            "/files/brand-launch-social-pack.zip",
            ["branding", "social", "launch"],
            [categories["branding"], categories["marketing"]],
        ),
        upsert_product(
            freelancers["fares"],
            "Sales Analytics Dashboard Kit",
            "Kit de visualisation de ventes avec KPIs, cohortes et suivi de performance commerciale.",
            "2.2.0",
            "MIT",
            58,
            "/files/sales-analytics-dashboard-kit.zip",
            ["analytics", "sales", "dashboard"],
            [categories["data"], categories["web"]],
        ),
        upsert_product(
            freelancers["sami"],
            "Ionic Mobile Screens Bundle",
            "Bundle d'ecrans mobiles prets a adapter pour onboarding, profil, notifications et checkout.",
            "1.0.4",
            "Commercial",
            44,
            "/files/ionic-mobile-screens-bundle.zip",
            ["ionic", "mobile", "screens"],
            [categories["mobile"], categories["design"]],
        ),
    ]

    offers = [
        upsert_offer(
            clients["ben"],
            "Developpement d'une plateforme e-learning",
            "Je cherche un developpeur pour creer une plateforme e-learning moderne avec suivi des cours.",
            2000,
            45,
        ),
        upsert_offer(
            clients["ben"],
            "Application mobile pour livraison locale",
            "Nous avons besoin d'une application mobile simple pour clients et livreurs.",
            3500,
            60,
        ),
        upsert_offer(
            clients["lina"],
            "Refonte UX d'un dashboard RH",
            "Refonte complete du dashboard RH avec meilleure lisibilite et parcours simplifie.",
            1200,
            30,
        ),
        upsert_offer(
            clients["lina"],
            "Automatisation marketing pour boutique Shopify",
            "Mise en place de workflows marketing et relance panier abandonne.",
            900,
            25,
        ),
        upsert_offer(
            clients["sarah"],
            "Creation d'un design system pour app fintech",
            "Nous cherchons un designer pour formaliser les composants, ecrans et regles d'usage.",
            1600,
            35,
        ),
        upsert_offer(
            clients["karim"],
            "Integration paiement et espace client",
            "Besoin d'un freelance pour connecter Stripe, gerer l'historique de commandes et les factures.",
            1800,
            28,
        ),
        upsert_offer(
            clients["ines"],
            "SEO et contenus pour lancement produit",
            "Accompagnement sur la structure SEO, pages piliers et calendrier editorial de lancement.",
            950,
            22,
        ),
        upsert_offer(
            clients["sarah"],
            "Dashboard interne pour suivi ventes",
            "Je veux un dashboard simple pour suivre ventes, paniers abandonnes et campagnes email.",
            1400,
            26,
            status="draft",
        ),
        upsert_offer(
            clients["mehdi"],
            "Refonte frontend Angular pour portail client",
            "Je cherche un freelance pour moderniser le portail client, clarifier les parcours et revoir le design.",
            2100,
            40,
        ),
        upsert_offer(
            clients["rim"],
            "Pack branding et lancement social media",
            "Besoin d'un branding complet avec kit social media pour accompagner un nouveau produit.",
            1250,
            24,
        ),
        upsert_offer(
            clients["oussema"],
            "Dashboard ventes et automatisation reporting",
            "Je veux centraliser mes donnees ventes et recevoir un reporting automatise chaque semaine.",
            1700,
            32,
        ),
    ]

    proposals = [
        upsert_proposal(
            offers[0],
            freelancers["donia"],
            1800,
            "Bonjour, je peux realiser cette plateforme avec Angular, Ionic et Flask en 15 jours.",
        ),
        upsert_proposal(
            offers[1],
            freelancers["donia"],
            3200,
            "Je propose une application mobile claire avec back-office et gestion de statuts.",
        ),
        upsert_proposal(
            offers[2],
            freelancers["amira"],
            1100,
            "Je peux reprendre le dashboard RH et proposer une UX plus fluide et plus moderne.",
        ),
        upsert_proposal(
            offers[3],
            freelancers["rayen"],
            850,
            "Je peux mettre en place vos automatisations marketing et tableaux de suivi rapidement.",
        ),
        upsert_proposal(
            offers[4],
            freelancers["nour"],
            1450,
            "Je peux construire un design system clair avec base tokens, composants et guidelines d'usage.",
        ),
        upsert_proposal(
            offers[5],
            freelancers["malek"],
            1700,
            "Je propose une integration Stripe fiable avec espace client et suivi des paiements.",
            status="acceptee",
        ),
        upsert_proposal(
            offers[5],
            freelancers["yassine"],
            1750,
            "Je peux couvrir le backend, la securite et la gestion documentaire autour des paiements.",
            status="refusee",
        ),
        upsert_proposal(
            offers[6],
            freelancers["aya"],
            880,
            "Je peux livrer une strategie SEO de lancement avec planning editorial et templates de contenu.",
        ),
        upsert_proposal(
            offers[0],
            freelancers["malek"],
            1950,
            "Je peux livrer une plateforme robuste avec espace etudiant, cours et paiements en ligne.",
        ),
        upsert_proposal(
            offers[8],
            freelancers["sami"],
            1980,
            "Je peux reprendre le frontend Angular avec une vraie structure de composants et une UI plus nette.",
        ),
        upsert_proposal(
            offers[9],
            freelancers["mariem"],
            1180,
            "Je propose un systeme de marque complet avec templates social media et assets de lancement.",
            status="acceptee",
        ),
        upsert_proposal(
            offers[10],
            freelancers["fares"],
            1650,
            "Je peux livrer un dashboard ventes et un reporting automatise fiable pour vos equipes.",
        ),
        upsert_proposal(
            offers[10],
            freelancers["walid"],
            1690,
            "Je peux aussi y ajouter une couche IA pour resumer automatiquement les indicateurs clefs.",
        ),
    ]

    upsert_conversation(
        clients["ben"],
        freelancers["donia"],
        offer=offers[0],
        proposal=proposals[0],
        gig=gigs[0],
        seed_messages=[
            (freelancers["donia"], "Bonjour, je suis disponible pour discuter du projet."),
            (clients["ben"], "Parfait, pouvez-vous m'envoyer une estimation detaillee ?"),
        ],
    )
    upsert_conversation(
        clients["lina"],
        freelancers["amira"],
        offer=offers[2],
        proposal=proposals[2],
        gig=gigs[4],
        seed_messages=[
            (freelancers["amira"], "Bonjour, j'ai bien analyse votre dashboard RH."),
            (clients["lina"], "Merci, j'aimerais voir une premiere direction graphique."),
        ],
    )
    upsert_conversation(
        clients["karim"],
        freelancers["malek"],
        offer=offers[5],
        proposal=proposals[5],
        gig=gigs[9],
        seed_messages=[
            (clients["karim"], "Bonjour, votre proposition m'interesse pour la partie paiement."),
            (freelancers["malek"], "Parfait, je peux aussi structurer l'espace client et les factures."),
            (clients["karim"], "Allons-y, j'aimerais demarrer rapidement."),
        ],
    )
    upsert_conversation(
        clients["ines"],
        freelancers["aya"],
        offer=offers[6],
        proposal=proposals[7],
        gig=gigs[10],
        seed_messages=[
            (clients["ines"], "Bonjour, j'ai besoin d'une vraie strategie de lancement."),
            (freelancers["aya"], "Je peux vous proposer un plan SEO + contenus sur 6 semaines."),
        ],
    )
    upsert_conversation(
        clients["sarah"],
        freelancers["nour"],
        offer=offers[4],
        proposal=proposals[4],
        gig=gigs[8],
        seed_messages=[
            (freelancers["nour"], "Bonjour, je peux partager une premiere structure de design system."),
            (clients["sarah"], "Super, j'attends votre proposition detaillee."),
        ],
    )
    upsert_conversation(
        clients["mehdi"],
        freelancers["sami"],
        offer=offers[8],
        proposal=proposals[8],
        gig=gigs[14],
        seed_messages=[
            (clients["mehdi"], "Bonjour, j'ai besoin d'un frontend plus moderne et plus clair."),
            (freelancers["sami"], "Je peux vous proposer une refonte Angular structuree avec design system leger."),
        ],
    )
    upsert_conversation(
        clients["rim"],
        freelancers["mariem"],
        offer=offers[9],
        proposal=proposals[9],
        gig=gigs[16],
        seed_messages=[
            (freelancers["mariem"], "Bonjour, je peux construire un univers de marque complet pour votre lancement."),
            (clients["rim"], "Parfait, j'aimerais aussi des templates pour les reseaux sociaux."),
        ],
    )
    upsert_conversation(
        clients["oussema"],
        freelancers["fares"],
        offer=offers[10],
        proposal=proposals[10],
        gig=gigs[17],
        seed_messages=[
            (clients["oussema"], "J'ai besoin d'un reporting ventes fiable et simple a lire."),
            (freelancers["fares"], "Je peux structurer les sources et automatiser les syntheses hebdomadaires."),
        ],
    )

    upsert_purchase(clients["ben"], products[0], 49, "/downloads/starter-kit.zip")
    upsert_purchase(clients["ben"], products[4], 45, "/downloads/ui-kit-ecommerce.zip")
    upsert_purchase(clients["lina"], products[6], 29, "/downloads/prompt-pack.zip")
    upsert_purchase(clients["sarah"], products[8], 42, "/downloads/mobile-ui-flow-pack.zip")
    upsert_purchase(clients["karim"], products[9], 48, "/downloads/checkout-components.zip")
    upsert_purchase(clients["ines"], products[10], 27, "/downloads/emailing-pack.zip")
    upsert_purchase(clients["ben"], products[12], 64, "/downloads/api-auth-roles.zip")
    upsert_purchase(clients["mehdi"], products[14], 52, "/downloads/admin-dashboard-ui-pack.zip")
    upsert_purchase(clients["rim"], products[15], 31, "/downloads/brand-launch-social-pack.zip")
    upsert_purchase(clients["oussema"], products[16], 58, "/downloads/sales-analytics-dashboard-kit.zip")
    upsert_purchase(clients["sarah"], products[17], 44, "/downloads/ionic-mobile-screens-bundle.zip")

    upsert_feedback(
        clients["ben"],
        target_user=freelancers["donia"],
        gig=gigs[0],
        comment="Tres bon service, communication fluide et resultat propre.",
    )
    upsert_feedback(
        clients["lina"],
        target_user=freelancers["amira"],
        gig=gigs[4],
        comment="Direction visuelle soignee et excellent sens du detail.",
    )
    upsert_feedback(
        clients["ben"],
        product=products[0],
        comment="Produit utile pour demarrer rapidement un projet.",
    )
    upsert_feedback(
        clients["lina"],
        product=products[6],
        comment="Pack de prompts tres pratique pour structurer le support client.",
    )
    upsert_feedback(
        clients["karim"],
        target_user=freelancers["malek"],
        gig=gigs[9],
        comment="Tres bonne maitrise du checkout et des paiements, implementation rassurante.",
    )
    upsert_feedback(
        clients["sarah"],
        target_user=freelancers["nour"],
        gig=gigs[8],
        comment="Audit mobile tres propre avec recommandations priorisees et faciles a suivre.",
    )
    upsert_feedback(
        clients["ines"],
        target_user=freelancers["aya"],
        gig=gigs[10],
        comment="Strategie editoriale claire, bonne comprehension de la marque et des objectifs SEO.",
    )
    upsert_feedback(
        clients["sarah"],
        product=products[8],
        comment="Le pack mobile est tres propre et m'a fait gagner un temps considerable sur Figma.",
    )
    upsert_feedback(
        clients["karim"],
        product=products[9],
        comment="Composants checkout bien penses, faciles a adapter a mon contexte.",
    )
    upsert_feedback(
        clients["ines"],
        product=products[10],
        comment="Templates emailing simples a personnaliser et tres utiles pour un lancement rapide.",
    )
    upsert_feedback(
        clients["ben"],
        target_user=freelancers["yassine"],
        gig=gigs[2],
        comment="Architecture backend serieuse avec une bonne vision des evolutions a long terme.",
    )
    upsert_feedback(
        clients["mehdi"],
        target_user=freelancers["sami"],
        gig=gigs[14],
        comment="Tres bon travail sur la structure Angular et excellente lisibilite des interfaces.",
    )
    upsert_feedback(
        clients["rim"],
        target_user=freelancers["mariem"],
        gig=gigs[16],
        comment="Univers visuel coherent et contenus de lancement tres bien adaptes a la marque.",
    )
    upsert_feedback(
        clients["oussema"],
        target_user=freelancers["fares"],
        gig=gigs[17],
        comment="Reporting bien organise et vision claire des KPIs a suivre chaque semaine.",
    )
    upsert_feedback(
        clients["mehdi"],
        product=products[14],
        comment="Le pack dashboard m'a aide a prototyper tres vite mon back-office.",
    )
    upsert_feedback(
        clients["rim"],
        product=products[15],
        comment="Les templates de lancement sont propres, utiles et faciles a personnaliser.",
    )
    upsert_feedback(
        clients["oussema"],
        product=products[16],
        comment="Dashboard kit clair et tres pratique pour monitorer mes ventes sans perdre de temps.",
    )
    upsert_feedback(
        clients["sarah"],
        product=products[17],
        comment="Bundle mobile cohérent et moderne, parfait pour accelerer une maquette Ionic.",
    )

    gig_pending = gigs[11]
    pending_product = products[11]
    report_client = clients["ben"]

    if not Report.objects(target_type="gig", target_id=str(gig_pending.id)).first():
        Report(
            reporter_id=report_client,
            target_type="gig",
            target_id=str(gig_pending.id),
            target_label=gig_pending.title,
            reason="Description trop vague, merci de verifier la qualite avant publication.",
            status="open",
        ).save()

    if not Report.objects(target_type="product", target_id=str(pending_product.id)).first():
        Report(
            reporter_id=report_client,
            target_type="product",
            target_id=str(pending_product.id),
            target_label=pending_product.title,
            reason="Le pack semble reutiliser des assets sans precision de licence.",
            status="reviewing",
        ).save()

    summary = {
        "users": User.objects.count(),
        "freelancer_profiles": FreelancerProfile.objects.count(),
        "categories": Category.objects.count(),
        "gigs_services": Gig.objects.count(),
        "offers_projects": Offer.objects.count(),
        "proposals": Proposal.objects.count(),
        "conversations": Conversation.objects.count(),
        "messages": Message.objects.count(),
        "products": Product.objects.count(),
        "purchases": Purchase.objects.count(),
        "feedbacks": Feedback.objects.count(),
        "reports": Report.objects.count(),
        "admin_email": admin.email,
        "default_password": DEFAULT_PASSWORD,
    }

    print("Seed termine avec succes.")
    for key, value in summary.items():
        print(f"{key}: {value}")


if __name__ == "__main__":
    app = create_app()
    with app.app_context():
        seed()
