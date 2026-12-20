from django.db.models import Count, Q
from django.shortcuts import get_object_or_404

from rest_framework import generics, serializers
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Community


class CommunitySerializer(serializers.ModelSerializer):
    creator = serializers.CharField(
        source="creator.username",
        read_only=True,
    )
    member_count = serializers.IntegerField(read_only=True)
    joined = serializers.SerializerMethodField()

    class Meta:
        model = Community
        fields = (
            "id",
            "name",
            "description",
            "creator",
            "member_count",
            "joined",
            "created_at",
        )
        read_only_fields = (
            "id",
            "creator",
            "member_count",
            "joined",
            "created_at",
        )

    def get_joined(self, community):
        request = self.context.get("request")
        if not request or not request.user.is_authenticated:
            return False

        return community.members.filter(pk=request.user.pk).exists()


class CommunityListCreateView(generics.ListCreateAPIView):
    permission_classes = (IsAuthenticated,)
    serializer_class = CommunitySerializer

    def get_queryset(self):
        queryset = (
            Community.objects
            .select_related("creator")
            .annotate(member_count=Count("members", distinct=True))
        )

        term = self.request.query_params.get("search", "").strip()

        if term:
            if term.isdigit():
                queryset = queryset.filter(pk=int(term))
            else:
                queryset = queryset.filter(
                    Q(name__icontains=term)
                    | Q(description__icontains=term)
                )

        return queryset.order_by("-created_at", "-id")

    def get_serializer_context(self):
        context = super().get_serializer_context()
        context["request"] = self.request
        return context

    def perform_create(self, serializer):
        community = serializer.save(creator=self.request.user)
        community.members.add(self.request.user)


class CommunityMembershipView(APIView):
    permission_classes = (IsAuthenticated,)

    def post(self, request, community_id, action):
        if action not in {"join", "leave"}:
            return Response(
                {"detail": "Unknown community action."},
                status=404,
            )

        community = get_object_or_404(
            Community.objects.select_related("creator").annotate(
                member_count=Count("members", distinct=True)
            ),
            pk=community_id,
        )

        if action == "join":
            community.members.add(request.user)
            message = "You joined the community."
        else:
            community.members.remove(request.user)
            message = "You left the community."

        community.refresh_from_db()
        community.member_count = community.members.count()

        serializer = CommunitySerializer(
            community,
            context={"request": request},
        )

        return Response({
            "message": message,
            "community": serializer.data,
        })