from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework import generics, serializers
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Community


class CommunitySerializer(serializers.ModelSerializer):
    creator = serializers.CharField(source="creator.username", read_only=True)
    member_count = serializers.IntegerField(source="members.count", read_only=True)
    joined = serializers.SerializerMethodField()

    class Meta:
        model = Community
        fields = ("id", "name", "description", "creator", "member_count", "joined", "created_at")
        read_only_fields = ("id", "creator", "member_count", "joined", "created_at")

    def get_joined(self, community):
        user = self.context["request"].user
        return community.members.filter(pk=user.pk).exists()


class CommunityListCreateView(generics.ListCreateAPIView):
    permission_classes = (IsAuthenticated,)
    serializer_class = CommunitySerializer

    def get_queryset(self):
        queryset = Community.objects.select_related("creator").prefetch_related("members")
        term = self.request.query_params.get("search", "").strip()
        if term:
            if term.isdigit():
                return queryset.filter(pk=int(term))
            return queryset.filter(Q(name__icontains=term) | Q(description__icontains=term))
        return queryset.order_by("?")[:20]

    def perform_create(self, serializer):
        community = serializer.save(creator=self.request.user)
        community.members.add(self.request.user)


class CommunityMembershipView(APIView):
    permission_classes = (IsAuthenticated,)

    def post(self, request, community_id, action):
        if action not in {"join", "leave"}:
            return Response({"detail": "Unknown community action."}, status=404)
        community = get_object_or_404(Community, pk=community_id)
        if action == "join":
            community.members.add(request.user)
            message = "You joined the community."
        else:
            community.members.remove(request.user)
            message = "You left the community."
        return Response({"message": message, "community": CommunitySerializer(community, context={"request": request}).data})
