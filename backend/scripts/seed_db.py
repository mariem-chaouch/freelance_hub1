import sys
from pathlib import Path
from datetime import datetime, timedelta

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


def upsert_user(nom: str, prenom: str, email: str, role: str, password: str = "123456"):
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


def seed():
    categories = {
        "web": upsert_category("Developpement Web", "Services et produits lies au web"),
        "mobile": upsert_category("Developpement Mobile", "Applications Android et iOS"),
        "design": upsert_category("Design UI/UX", "Interfaces, maquettes et branding"),
    }

    client = upsert_user("Ben", "Salah", "client@freelancehub.com", "client")
    freelancer_one = upsert_user("Chaouch", "Donia", "donia@freelancehub.com", "freelancer")
    freelancer_two = upsert_user("Mansour", "Yassine", "yassine@freelancehub.com", "freelancer")
    admin = upsert_user("Admin", "System", "admin@freelancehub.com", "admin")

    FreelancerProfile.objects(user_id=freelancer_one).modify(
        upsert=True,
        new=True,
        set__bio="Developpeuse full stack specialisee Angular, Flask et MongoDB.",
        set__skills=["Angular", "Flask", "MongoDB", "Ionic"],
        set__cvUrl="/uploads/donia-cv.pdf",
        set__portfolioLinks=[
            "https://github.com/donia/demo-app",
            "https://behance.net/donia-ui",
        ],
        set__validationStatus="approved",
        set_on_insert__user_id=freelancer_one,
    )

    FreelancerProfile.objects(user_id=freelancer_two).modify(
        upsert=True,
        new=True,
        set__bio="Developpeur backend et mobile pour plateformes SaaS.",
        set__skills=["Python", "Flask", "MongoDB", "Ionic"],
        set__cvUrl="/uploads/yassine-cv.pdf",
        set__portfolioLinks=[
            "https://github.com/yassine/api-marketplace",
        ],
        set__validationStatus="approved",
        set_on_insert__user_id=freelancer_two,
    )

    gig_one = Gig.objects(title="Creation d'application mobile Ionic").first()
    if not gig_one:
        gig_one = Gig(
            freelancer_id=freelancer_one,
            title="Creation d'application mobile Ionic",
            description="Je developpe votre application mobile hybride avec Ionic et Angular.",
            price=500,
            tags=["ionic", "mobile", "angular"],
            category_ids=[categories["mobile"], categories["web"]],
            status="approved",
        ).save()

    gig_two = Gig.objects(title="API Flask + MongoDB pour marketplace").first()
    if not gig_two:
        gig_two = Gig(
            freelancer_id=freelancer_two,
            title="API Flask + MongoDB pour marketplace",
            description="Je construis un backend Flask propre avec MongoDB Atlas.",
            price=650,
            tags=["flask", "mongodb", "api"],
            category_ids=[categories["web"]],
            status="approved",
        ).save()

    gig_pending = Gig.objects(title="Audit UX complet pour application SaaS").first()
    if not gig_pending:
        gig_pending = Gig(
            freelancer_id=freelancer_one,
            title="Audit UX complet pour application SaaS",
            description="Je livre un audit ergonomique, heuristique et actionnable pour votre produit.",
            price=320,
            tags=["ux", "audit", "saas"],
            category_ids=[categories["design"]],
            status="pending",
        ).save()

    offer = Offer.objects(title="Developpement d'une plateforme e-learning").first()
    if not offer:
        offer = Offer(
            client_id=client,
            title="Developpement d'une plateforme e-learning",
            description="Je cherche un developpeur pour creer une plateforme e-learning moderne.",
            budget=2000,
            deadline=datetime.utcnow() + timedelta(days=45),
            status="open",
        ).save()

    proposal = Proposal.objects(offer_id=offer, freelancer_id=freelancer_one).first()
    if not proposal:
        proposal = Proposal(
            offer_id=offer,
            freelancer_id=freelancer_one,
            amount=1800,
            message="Bonjour, je peux realiser ce projet en 15 jours.",
            status="en_attente",
        ).save()

    product = Product.objects(title="Starter Kit Flask + Ionic").first()
    if not product:
        product = Product(
            freelancer_id=freelancer_one,
            title="Starter Kit Flask + Ionic",
            description="Kit de demarrage complet pour projet mobile et backend.",
            version="1.0.0",
            license="MIT",
            price=49,
            fileUrl="/files/starter-kit.zip",
            tags=["flask", "ionic", "starter-kit"],
            category_ids=[categories["web"], categories["mobile"]],
            status="approved",
        ).save()

    pending_product = Product.objects(title="UI Kit Admin Angular").first()
    if not pending_product:
        pending_product = Product(
            freelancer_id=freelancer_two,
            title="UI Kit Admin Angular",
            description="Bibliotheque de composants et templates pour dashboards admin.",
            version="0.9.0",
            license="Commercial",
            price=79,
            fileUrl="/files/ui-kit-admin.zip",
            tags=["angular", "admin", "dashboard"],
            category_ids=[categories["design"], categories["web"]],
            status="pending",
        ).save()

    conversation = Conversation.objects(proposal_id=proposal).first()
    if not conversation:
        conversation = Conversation(
            participants=[client, freelancer_one],
            offer_id=offer,
            proposal_id=proposal,
            gig_id=gig_one,
            lastMessage=LastMessage(
                sender_id=freelancer_one,
                content="Bonjour, je suis disponible pour discuter du projet.",
            ),
        ).save()

    if not Message.objects(conversation_id=conversation).first():
        Message(
            conversation_id=conversation,
            sender_id=freelancer_one,
            content="Bonjour, je suis disponible pour discuter du projet.",
            type="text",
            isRead=False,
        ).save()
        Message(
            conversation_id=conversation,
            sender_id=client,
            content="Parfait, pouvez-vous m'envoyer une estimation detaillee ?",
            type="text",
            isRead=False,
        ).save()

    purchase = Purchase.objects(client_id=client, product_id=product).first()
    if not purchase:
        purchase = Purchase(
            client_id=client,
            product_id=product,
            amount=49,
            downloadUrl="/downloads/starter-kit.zip",
        ).save()

    if not Feedback.objects(user_id=client, target_user_id=freelancer_one, gig_id=gig_one).first():
        Feedback(
            user_id=client,
            target_user_id=freelancer_one,
            gig_id=gig_one,
            comment="Tres bon service, communication fluide et resultat propre.",
        ).save()

    if not Feedback.objects(user_id=client, product_id=product).first():
        Feedback(
            user_id=client,
            product_id=product,
            comment="Produit utile pour demarrer rapidement un projet.",
        ).save()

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
        "gigs": Gig.objects.count(),
        "offers": Offer.objects.count(),
        "proposals": Proposal.objects.count(),
        "conversations": Conversation.objects.count(),
        "messages": Message.objects.count(),
        "products": Product.objects.count(),
        "purchases": Purchase.objects.count(),
        "feedbacks": Feedback.objects.count(),
        "reports": Report.objects.count(),
        "admin_email": admin.email,
        "default_password": "123456",
    }

    print("Seed termine avec succes.")
    for key, value in summary.items():
        print(f"{key}: {value}")


if __name__ == "__main__":
    app = create_app()
    with app.app_context():
        seed()
