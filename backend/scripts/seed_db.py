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


def upsert_freelancer_profile(user, bio: str, skills: list[str], cv_url: str, portfolio_links: list[str]):
    return FreelancerProfile.objects(user_id=user).modify(
        upsert=True,
        new=True,
        set__bio=bio,
        set__skills=skills,
        set__cvUrl=cv_url,
        set__portfolioLinks=portfolio_links,
        set__validationStatus="approved",
        set_on_insert__user_id=user,
    )


def upsert_gig(
    freelancer,
    title: str,
    description: str,
    price: float,
    tags: list[str],
    categories: list[Category],
):
    gig = Gig.objects(title=title, freelancer_id=freelancer).first()
    if gig:
        gig.description = description
        gig.price = price
        gig.tags = tags
        gig.category_ids = categories
        gig.status = "approved"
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
        status="approved",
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
        product.status = "approved"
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
        status="approved",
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
    }

    freelancers = {
        "donia": upsert_user("Chaouch", "Donia", "donia@freelancehub.com", "freelancer"),
        "yassine": upsert_user("Mansour", "Yassine", "yassine@freelancehub.com", "freelancer"),
        "amira": upsert_user("Khelifi", "Amira", "amira@freelancehub.com", "freelancer"),
        "rayen": upsert_user("Ferjani", "Rayen", "rayen@freelancehub.com", "freelancer"),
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

    upsert_purchase(clients["ben"], products[0], 49, "/downloads/starter-kit.zip")
    upsert_purchase(clients["ben"], products[4], 45, "/downloads/ui-kit-ecommerce.zip")
    upsert_purchase(clients["lina"], products[6], 29, "/downloads/prompt-pack.zip")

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

    if not Report.objects(target_type="gig", target_id=str(gig_pending.id)).first():
        Report(
            reporter_id=client,
            target_type="gig",
            target_id=str(gig_pending.id),
            target_label=gig_pending.title,
            reason="Description trop vague, merci de verifier la qualite avant publication.",
            status="open",
        ).save()

    if not Report.objects(target_type="product", target_id=str(pending_product.id)).first():
        Report(
            reporter_id=client,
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
